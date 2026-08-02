"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { KeyRound, UserPlus, Ban, RotateCcw, RefreshCw } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { t } from "@/lib/i18n";
import { isAppRole, type AppRole } from "@/lib/authz";
import {
  listMembers,
  setSharesCosts,
  type ManagedMember as ManagedUser,
} from "@/app/actions/members";

type SetRoleArg = Parameters<typeof authClient.admin.setRole>[0]["role"];

function generatePassword(length = 12): string {
  const chars =
    "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789@#%";
  const arr = new Uint32Array(length);
  crypto.getRandomValues(arr);
  return Array.from(arr, (n) => chars[n % chars.length]).join("");
}

export function UsersManager({ currentUserId }: { currentUserId: string }) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [resetUser, setResetUser] = useState<ManagedUser | null>(null);

  // Read through our own server action rather than authClient.admin.listUsers:
  // Better Auth doesn't know about `sharesCosts` and would not return it.
  const load = useCallback(async () => {
    setLoading(true);
    const res = await listMembers();
    setLoading(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setUsers(res.members);
  }, []);

  useEffect(() => {
    // Initial data fetch (async; setState happens after the request resolves).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  async function toggleBan(u: ManagedUser) {
    const action = u.banned
      ? authClient.admin.unbanUser({ userId: u.id })
      : authClient.admin.banUser({ userId: u.id });
    const { error } = await action;
    if (error) {
      toast.error("Action impossible.");
      return;
    }
    toast.success(u.banned ? `${u.name} réactivé.` : `${u.name} désactivé.`);
    load();
  }

  async function changeRole(u: ManagedUser, role: AppRole) {
    const { error } = await authClient.admin.setRole({
      userId: u.id,
      // Better Auth's client types expose only its built-in "admin" | "user"
      // union and don't reflect the roles configured in src/lib/auth.ts
      // ("admin" | "member"). Widening to the parameter's own type keeps this
      // honest — and it stops compiling if the library ever narrows it further.
      role: role as SetRoleArg,
    });
    if (error) {
      toast.error("Changement de rôle impossible.");
      return;
    }
    toast.success("Rôle mis à jour.");
    load();
  }

  async function changeSharesCosts(u: ManagedUser, sharesCosts: boolean) {
    const res = await setSharesCosts(u.id, sharesCosts);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(
      sharesCosts
        ? `${u.name} participe au partage.`
        : `${u.name} ne participe plus au partage.`,
    );
    load();
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between">
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className="size-4" />
          Actualiser
        </Button>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <UserPlus className="size-4" />
          {t.admin.add}
        </Button>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t.admin.name}</TableHead>
              <TableHead>{t.admin.email}</TableHead>
              <TableHead>{t.admin.role}</TableHead>
              <TableHead>{t.members.sharesCosts}</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead className="text-right">{t.common.actions}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((u) => {
              const isSelf = u.id === currentUserId;
              return (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">{u.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {u.email}
                  </TableCell>
                  <TableCell>
                    <Select
                      value={u.role ?? "member"}
                      onValueChange={(v) => v && isAppRole(v) && changeRole(u, v)}
                      disabled={isSelf}
                    >
                      <SelectTrigger size="sm" className="w-36">
                        <SelectValue>
                          {(v) =>
                            v === "admin"
                              ? t.admin.roleAdmin
                              : t.admin.roleMember
                          }
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="admin">
                          {t.admin.roleAdmin}
                        </SelectItem>
                        <SelectItem value="member">
                          {t.admin.roleMember}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Select
                      value={u.sharesCosts ? "owner" : "complice"}
                      onValueChange={(v) =>
                        v && changeSharesCosts(u, v === "owner")
                      }
                    >
                      <SelectTrigger size="sm" className="w-40">
                        <SelectValue>
                          {(v) =>
                            v === "owner"
                              ? t.members.owner
                              : t.members.complice
                          }
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="owner">{t.members.owner}</SelectItem>
                        <SelectItem value="complice">
                          {t.members.complice}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    {u.banned ? (
                      <Badge variant="outline" className="text-negative">
                        {t.admin.inactive}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-positive">
                        {t.admin.active}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setResetUser(u)}
                      >
                        <KeyRound className="size-4" />
                        <span className="sr-only sm:not-sr-only">
                          {t.admin.resetPassword}
                        </span>
                      </Button>
                      {!isSelf && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleBan(u)}
                        >
                          {u.banned ? (
                            <RotateCcw className="size-4" />
                          ) : (
                            <Ban className="size-4" />
                          )}
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {!loading && users.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                  {t.common.none}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <CreateUserDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={load}
      />
      <ResetPasswordDialog
        user={resetUser}
        onOpenChange={(open) => !open && setResetUser(null)}
      />
    </div>
  );
}

function CreateUserDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("member");
  const [share, setShare] = useState("owner");
  const [password, setPassword] = useState(generatePassword());
  const [submitting, setSubmitting] = useState(false);

  function reset() {
    setName("");
    setEmail("");
    setRole("member");
    setShare("owner");
    setPassword(generatePassword());
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const { data, error } = await authClient.admin.createUser({
      name,
      email,
      password,
      role: role as "admin" | "user",
    });
    // Better Auth doesn't know about `sharesCosts`, so the row lands on the DB
    // default (propriétaire) and a complice is flipped immediately after.
    if (!error && share === "complice" && data?.user?.id) {
      const res = await setSharesCosts(data.user.id, false);
      if (!res.ok) toast.error(res.error);
    }
    setSubmitting(false);
    if (error) {
      toast.error(error.message ?? "Création impossible.");
      return;
    }
    toast.success(`Compte créé pour ${name}.`, {
      description: `Mot de passe initial : ${password}`,
      duration: 15000,
    });
    onCreated();
    onOpenChange(false);
    reset();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-heading">{t.admin.add}</DialogTitle>
          <DialogDescription>
            Transmettez le mot de passe initial au membre ; il pourra le
            changer ensuite.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="new-name">{t.admin.name}</Label>
            <Input
              id="new-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-email">{t.admin.email}</Label>
            <Input
              id="new-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-role">{t.admin.role}</Label>
            <Select value={role} onValueChange={(v) => v && setRole(v)}>
              <SelectTrigger id="new-role" className="w-full">
                <SelectValue>
                  {(v) =>
                    v === "admin" ? t.admin.roleAdmin : t.admin.roleMember
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="member">{t.admin.roleMember}</SelectItem>
                <SelectItem value="admin">{t.admin.roleAdmin}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-share">{t.members.sharesCosts}</Label>
            <Select value={share} onValueChange={(v) => v && setShare(v)}>
              <SelectTrigger id="new-share" className="w-full">
                <SelectValue>
                  {(v) => (v === "owner" ? t.members.owner : t.members.complice)}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="owner">{t.members.owner}</SelectItem>
                <SelectItem value="complice">{t.members.complice}</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {share === "owner" ? t.members.ownerHint : t.members.compliceHint}
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-password">{t.admin.tempPassword}</Label>
            <div className="flex gap-2">
              <Input
                id="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="font-mono"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setPassword(generatePassword())}
                aria-label="Générer"
              >
                <RefreshCw className="size-4" />
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
            >
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? t.common.saving : t.common.add}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ResetPasswordDialog({
  user,
  onOpenChange,
}: {
  user: ManagedUser | null;
  onOpenChange: (open: boolean) => void;
}) {
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    // Generate a fresh suggested password each time the dialog targets a user.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (user) setPassword(generatePassword());
  }, [user]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSubmitting(true);
    const { error } = await authClient.admin.setUserPassword({
      userId: user.id,
      newPassword: password,
    });
    setSubmitting(false);
    if (error) {
      toast.error("Réinitialisation impossible.");
      return;
    }
    toast.success(`Mot de passe réinitialisé pour ${user.name}.`, {
      description: `Nouveau mot de passe : ${password}`,
      duration: 15000,
    });
    onOpenChange(false);
  }

  return (
    <Dialog open={!!user} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-heading">
            {t.admin.resetPassword}
          </DialogTitle>
          <DialogDescription>{user?.email}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="reset-password">{t.admin.tempPassword}</Label>
            <div className="flex gap-2">
              <Input
                id="reset-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="font-mono"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setPassword(generatePassword())}
                aria-label="Générer"
              >
                <RefreshCw className="size-4" />
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
            >
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? t.common.saving : t.common.confirm}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
