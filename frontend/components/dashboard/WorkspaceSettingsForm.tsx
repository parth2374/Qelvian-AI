"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, FolderGit2, LoaderCircle, Lock, Plus, Save, Upload, X } from "lucide-react";

import { ICONS } from "@/components/onboarding/WorkspaceOnboarding";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";

const SECTION = "rounded-2xl border border-white/8 bg-[#0d0d0f] p-5 shadow-[0_8px_40px_rgba(0,0,0,0.25)] sm:p-7";
const INPUT = "mt-2 h-11 w-full rounded-lg border border-white/10 bg-[#080809] px-3 text-sm text-white placeholder:text-zinc-600 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/10";

const rise = (index: number) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.4, delay: index * 0.08, ease: "easeOut" as const },
});

export default function WorkspaceSettingsForm() {
  const workspace = useQuery(api.workspaces.getActiveWorkspace);
  const generateUploadUrl = useMutation(api.workspaces.generateLogoUploadUrl);
  const updateSettings = useMutation(api.workspaces.updateWorkspaceSettings);

  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("layers");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!workspace || workspace._id === loadedId) return;

    setLoadedId(workspace._id);
    setName(workspace.name);
    setIcon(workspace.icon);
  }, [workspace, loadedId]);

  useEffect(() => {
    if (!logoFile) {
      setLogoPreview(null);
      return;
    }

    const url = URL.createObjectURL(logoFile);
    setLogoPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [logoFile]);

  if (workspace === undefined) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-5 p-4 sm:p-6">
        <Skeleton className="h-64 w-full rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    );
  }

  if (workspace === null) {
    return <p className="p-6 text-sm text-zinc-400">No active workspace found.</p>;
  }

  const shownLogo = logoPreview ?? (removeLogo ? null : workspace.logoUrl);
  const IconComponent = ICONS.find((item) => item.id === icon)?.Icon;
  const dirty = name.trim() !== workspace.name || icon !== workspace.icon || Boolean(logoFile) || removeLogo;
  const repository = workspace.repository;

  async function save() {
    if (!workspace) return;

    const trimmed = name.trim();

    if (trimmed.length < 2) {
      setError("Workspace name must contain at least 2 characters.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      let storageId: Id<"_storage"> | undefined;

      if (logoFile) {
        if (!["image/png", "image/jpeg", "image/webp"].includes(logoFile.type) || logoFile.size > 1024 * 1024) {
          throw new Error("Upload a PNG, JPG or WebP image up to 1 MB.");
        }

        const uploadUrl = await generateUploadUrl({});
        const response = await fetch(uploadUrl, { method: "POST", headers: { "Content-Type": logoFile.type }, body: logoFile });

        if (!response.ok) throw new Error("Logo upload failed.");

        const uploaded = await response.json();
        storageId = uploaded.storageId;
      }

      await updateSettings({ workspaceId: workspace._id, name: trimmed, icon, logoStorageId: storageId, removeLogo: removeLogo && !logoFile });

      setLogoFile(null);
      setRemoveLogo(false);
      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save your changes.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 p-4 pb-10 sm:p-6">
      <motion.div {...rise(0)}>
        <p className="text-xs font-medium text-emerald-400">Settings</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Workspace settings</h1>
        <p className="mt-2 text-sm text-zinc-400">Change how this workspace looks. Your agents, board and pull requests stay as they are.</p>
      </motion.div>

      <motion.section {...rise(1)} className={SECTION}>
        <div className="mb-6">
          <h2 className="text-sm font-semibold text-zinc-100">Workspace details</h2>
          <p className="mt-1 text-xs text-zinc-500">Give your workspace a name and an identity.</p>
        </div>

        <div className="grid gap-6 sm:grid-cols-[150px_1fr]">
          <div className="flex flex-col items-center gap-2">
            <motion.div
              key={shownLogo ?? icon}
              initial={{ scale: 0.75, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 18 }}
              className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border border-emerald-400/20 bg-emerald-400/10 shadow-[0_0_30px_rgba(16,185,129,0.08)]"
            >
              {shownLogo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={shownLogo} alt="Workspace logo" className="h-full w-full object-cover" />
              ) : IconComponent ? (
                <IconComponent className="h-8 w-8 text-emerald-400" />
              ) : null}
            </motion.div>

            <p className="max-w-35 truncate text-xs text-slate-500">{name || "Your workspace"}</p>
          </div>

          <div className="min-w-0 space-y-5">
            <div>
              <label htmlFor="workspace-name" className="text-xs font-medium">Workspace name</label>
              <input id="workspace-name" value={name} onChange={(event) => setName(event.target.value.slice(0, 48))} maxLength={48} placeholder="e.g. Qelvian Development" className={INPUT} />
              <p className="mt-1 text-[11px] text-slate-400">
                Usually your product or project name.
                <span className="float-right">{name.length}/48</span>
              </p>
            </div>

            <div>
              <label className="text-xs font-medium">Icon</label>

              <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
                {ICONS.map(({ id, Icon }) => (
                  <motion.button
                    key={id}
                    type="button"
                    whileHover={{ y: -3, scale: 1.04 }}
                    whileTap={{ scale: 0.92 }}
                    onClick={() => {
                      setIcon(id);
                      setLogoFile(null);
                      setRemoveLogo(true);
                    }}
                    className={cn("flex h-12 items-center justify-center rounded-lg border transition-all duration-200", icon === id && !shownLogo ? "border-emerald-400/50 bg-emerald-400/10 text-emerald-400 ring-2 ring-emerald-400/10" : "border-white/8 bg-[#111113] text-zinc-500 hover:border-emerald-400/30 hover:bg-emerald-400/5 hover:text-emerald-400")}
                  >
                    <Icon className="h-5 w-5" />
                  </motion.button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-zinc-300">Custom logo</label>

              <label className="mt-2 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed border-white/10 bg-[#080809] p-3 transition hover:border-emerald-400/40 hover:bg-emerald-400/3">
                <div className="flex min-w-0 items-center gap-3">
                  <Upload className="h-5 w-5 shrink-0 text-slate-400" />

                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium">{logoFile ? logoFile.name : "Upload your own logo"}</p>
                    <p className="mt-1 text-[10px] text-slate-400">PNG, JPG or WebP up to 1 MB.</p>
                  </div>
                </div>

                <span className="shrink-0 rounded-lg border border-white/10 bg-white/4 px-3 py-2 text-xs font-medium text-zinc-300">Browse</span>

                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];

                    if (file) {
                      setLogoFile(file);
                      setRemoveLogo(false);
                    }
                  }}
                />
              </label>

              {shownLogo && (
                <button type="button" onClick={() => { setLogoFile(null); setRemoveLogo(true); }} className="mt-2 flex items-center gap-1 text-xs text-red-400 hover:text-red-300">
                  <X className="h-3 w-3" />
                  Remove custom logo
                </button>
              )}
            </div>
          </div>
        </div>
      </motion.section>

      <motion.section {...rise(2)} className={SECTION}>
        <div className="mb-5">
          <h2 className="text-sm font-semibold">GitHub repository</h2>
          <p className="mt-1 text-xs text-slate-500">The repository your AI agents work on.</p>
        </div>

        {repository && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/7 p-3 ring-1 ring-emerald-500/10">
            <div className="flex min-w-0 items-center gap-3">
              <FolderGit2 className="h-5 w-5 shrink-0 text-zinc-400" />

              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-zinc-200">{repository.fullName}</p>
                <p className="mt-1 truncate text-[10px] text-zinc-500">{repository.description || "No description"} · {repository.defaultBranch}</p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {repository.isPrivate && <Lock className="h-3.5 w-3.5 text-slate-400" />}
              <Check className="h-5 w-5 text-emerald-400" />
            </div>
          </div>
        )}

        <p className="mt-3 text-[11px] leading-5 text-zinc-500">
          The repository is fixed for a workspace, because the board, pull requests and activity all belong to it. To work on a different repository, create a new workspace.
        </p>

        <Link href="/workspaces/new?mode=add" className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300">
          <Plus className="h-3.5 w-3.5" />
          New workspace
        </Link>
      </motion.section>

      <AnimatePresence>
        {error && (
          <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300">
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div {...rise(3)} className="flex items-center justify-between gap-3">
        <p className="text-[11px] text-slate-400">{dirty ? "You have unsaved changes." : "Everything is saved."}</p>

        <motion.button
          type="button"
          whileHover={{ scale: dirty ? 1.03 : 1 }}
          whileTap={{ scale: dirty ? 0.96 : 1 }}
          disabled={saving || !dirty}
          onClick={save}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-3 text-xs font-semibold text-black shadow-[0_0_20px_rgba(16,185,129,0.12)] transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={saving ? "saving" : saved ? "saved" : "idle"} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -10, opacity: 0 }} transition={{ duration: 0.18 }} className="flex items-center gap-2">
              {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
              {saving ? "Saving..." : saved ? "Saved" : "Save changes"}
            </motion.span>
          </AnimatePresence>
        </motion.button>
      </motion.div>
    </div>
  );
}