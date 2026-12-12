"use client";

import { useEffect, useState, useMemo } from "react";

import { useMutation, useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";

import { motion, AnimatePresence } from "framer-motion";

import {
  Layers,
  Rocket,
  Code2,
  Terminal,
  Bot,
  Sparkles,
  Zap,
  Boxes,
  Cpu,
  Database,
  Globe,
  Shield,
  Upload,
  Check,
  ArrowRight,
  ArrowLeft,
  Search,
  Lock,
  GitBranch,
  RefreshCw,
  FolderGit2,
  X,
} from "lucide-react";

import { useRouter, useSearchParams } from "next/navigation";

export const ICONS = [
  { id: "rocket", Icon: Rocket },
  { id: "code", Icon: Code2 },
  { id: "terminal", Icon: Terminal },
  { id: "bot", Icon: Bot },
  { id: "sparkles", Icon: Sparkles },
  { id: "zap", Icon: Zap },
  { id: "layers", Icon: Layers },
  { id: "boxes", Icon: Boxes },
  { id: "cpu", Icon: Cpu },
  { id: "database", Icon: Database },
  { id: "globe", Icon: Globe },
  { id: "shield", Icon: Shield },
];

type Repository = {
  githubId: number;
  nodeId: string;
  name: string;
  fullName: string;
  description?: string;
  htmlUrl: string;
  cloneUrl: string;
  defaultBranch: string;
  isPrivate: boolean;
  language?: string;
  stars: number;
  ownerLogin: string;
};

const panelVariants = {
  hidden: {
    opacity: 0,
    y: 18,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.4,
      ease: "easeOut" as const,
    },
  },
};

export default function WorkspaceOnboarding() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const isAddingWorkspace = searchParams.get("mode") === "add";

  const user = useQuery(api.users.getCurrentUser);

  const connection = useQuery(api.github.getConnection);

  const generateUploadUrl = useMutation(api.workspaces.generateLogoUploadUrl);

  const [workspaceName, setWorkspaceName] = useState("");

  const [selectedIcon, setSelectedIcon] = useState("layers");

  const [logoFile, setLogoFile] = useState<File | null>(null);

  const [logoPreview, setLogoPreview] = useState<string | null>(null);

  const [logoStorageId, setLogoStorageId] = useState<any>(undefined);

  const [repositories, setRepositories] = useState<Repository[]>([]);

  const [selectedRepository, setSelectedRepository] =
    useState<Repository | null>(null);

  const [search, setSearch] = useState("");

  const [loadingRepositories, setLoadingRepositories] = useState(false);

  const [saving, setSaving] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const [githubAccount, setGithubAccount] = useState<any>(null);

  const [creatingWorkspace, setCreatingWorkspace] = useState(false);

  const [workspaceId, setWorkspaceId] = useState<string | null>(null);

  const [backendWorkspaceId, setBackendWorkspaceId] = useState<string | null>(
    null,
  );

  const [workspaceStatus, setWorkspaceStatus] = useState<string | null>(null);

  const [activeStep, setActiveStep] = useState(1);

  const connected = Boolean(connection);

  const filteredRepositories = useMemo(
    () =>
      repositories.filter((repo) => {
        const value = search.toLowerCase();

        return (
          repo.fullName.toLowerCase().includes(value) ||
          repo.description?.toLowerCase().includes(value)
        );
      }),
    [repositories, search],
  );

  const selectedIconData = ICONS.find((item) => item.id === selectedIcon);

  useEffect(() => {
    if (!logoFile) {
      setLogoPreview(null);
      return;
    }

    const url = URL.createObjectURL(logoFile);

    setLogoPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [logoFile]);

  useEffect(() => {
    if (!connection) return;

    setGithubAccount({
      login: connection.accountLogin,
      avatarUrl: connection.accountAvatarUrl,
    });
  }, [connection]);

  useEffect(() => {
    const status = searchParams.get("github");

    if (status === "connected") {
      loadRepositories();
    }

    if (status === "error") {
      const reason = searchParams.get("reason");
      const detail = searchParams.get("detail");
      setError(
        `GitHub connection failed${reason ? ` (${reason})` : ""}${detail ? `: ${detail}` : ""}. Please try again.`
      );
    }
  }, [searchParams]);

  async function loadRepositories() {
    setLoadingRepositories(true);
    setError(null);

    try {
      const response = await fetch("/api/github/repositories", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not load repositories.");
      }

      setRepositories(data.repositories || []);

      setGithubAccount(data.account || null);

      setActiveStep(3);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Repository loading failed.",
      );
    } finally {
      setLoadingRepositories(false);
    }
  }

  useEffect(() => {
    if (connection?._id) {
      void loadRepositories();
    }
  }, [connection?._id]);

  async function uploadLogo() {
    if (!logoFile) {
      return undefined;
    }

    if (
      !["image/png", "image/jpeg", "image/webp"].includes(logoFile.type) ||
      logoFile.size > 1024 * 1024
    ) {
      throw new Error("Upload a PNG, JPG or WebP image up to 1 MB.");
    }

    const uploadUrl = await generateUploadUrl({});

    const uploadResponse = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        "Content-Type": logoFile.type,
      },
      body: logoFile,
    });

    if (!uploadResponse.ok) {
      throw new Error("Logo upload failed.");
    }

    const uploaded = await uploadResponse.json();

    setLogoStorageId(uploaded.storageId);

    return uploaded.storageId;
  }

  async function createWorkspace() {
    if (!workspaceName.trim()) {
      setError("Please enter a workspace name.");
      return;
    }

    if (!selectedRepository) {
      setError("Please select a repository.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const uploadedLogoId = await uploadLogo();

      const response = await fetch("/api/workspaces", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: workspaceName.trim(),
          icon: selectedIcon,
          logoStorageId: uploadedLogoId,
          githubId: selectedRepository.githubId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Workspace creation failed.");
      }

      setWorkspaceId(data.workspaceId);
      setBackendWorkspaceId(data.backendWorkspaceId);
      setWorkspaceStatus("cloning");
      setCreatingWorkspace(true);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Could not create workspace.",
      );
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    if (!creatingWorkspace || !workspaceId || !backendWorkspaceId) {
      return;
    }

    let cancelled = false;

    async function checkStatus() {
      while (!cancelled) {
        try {
          const response = await fetch(
            `/api/workspaces/status?workspaceId=${encodeURIComponent(workspaceId!)}`,
            {
              cache: "no-store",
            },
          );

          const data = await response.json();

          if (!response.ok) {
            throw new Error(data.error || "Workspace status check failed.");
          }

          if (cancelled) return;

          setWorkspaceStatus(data.status);

          if (data.status === "ready") {
            router.replace("/dashboard");
            return;
          }

          if (data.status === "failed") {
            setError(data.error || "Repository preparation failed.");
            setCreatingWorkspace(false);
            return;
          }

          await new Promise((resolve) => setTimeout(resolve, 2000));
        } catch (error) {
          if (cancelled) return;

          setError(
            error instanceof Error
              ? error.message
              : "Could not check workspace status.",
          );

          setCreatingWorkspace(false);
          return;
        }
      }
    }

    void checkStatus();

    return () => {
      cancelled = true;
    };
  }, [creatingWorkspace, workspaceId, backendWorkspaceId, router]);

  useEffect(() => {
    if (user?.onboardingCompleted && !isAddingWorkspace) {
      router.replace("/dashboard");
    }
  }, [user?.onboardingCompleted, isAddingWorkspace, router]);

  if (user === undefined || connection === undefined) {
    return (
      
<div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#09090b]">
  {/* Background ambient glow */}
  <div className="absolute h-72 w-72 rounded-full bg-emerald-500/8 blur-[100px] animate-pulse" />

  {/* Loading content */}
  <motion.div
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5 }}
    className="relative flex flex-col items-center gap-6"
  >
    {/* Animated loader */}
    <div className="relative flex h-16 w-16 items-center justify-center">
      <motion.div
        animate={{ rotate: 360 }}
        transition={{
          duration: 2,
          repeat: Infinity,
          ease: "linear",
        }}
        className="absolute inset-0 rounded-full border-2 border-transparent border-t-emerald-400 border-r-emerald-400/30"
      />

      <motion.div
        animate={{ rotate: -360 }}
        transition={{
          duration: 3,
          repeat: Infinity,
          ease: "linear",
        }}
        className="absolute inset-2 rounded-full border border-emerald-500/20 border-b-emerald-400/70"
      />

      <div className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_15px_rgba(52,211,153,0.9)]" />
    </div>

    {/* Brand */}
    <div className="flex flex-col items-center gap-2">
      <motion.p
        animate={{ opacity: [0.5, 1, 0.5] }}
        transition={{
          duration: 2,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="text-sm font-medium tracking-[0.2em] text-zinc-200"
      >
        QELVIAN AI
      </motion.p>

      <p className="text-xs tracking-wide text-zinc-500">
        Preparing your workspace...
      </p>
    </div>

    {/* Animated progress indicator */}
    <div className="h-0.5 w-32 overflow-hidden rounded-full bg-zinc-800">
      <motion.div
        animate={{ x: ["-100%", "200%"] }}
        transition={{
          duration: 1.5,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="h-full w-1/2 rounded-full bg-linear-to-r from-transparent via-emerald-400 to-transparent"
      />
    </div>
  </motion.div>
</div>

    );
  }

  

  return (
    <main className="min-h-screen bg-[#050505] px-4 py-8 text-zinc-100 sm:px-6">
      <div className="mx-auto max-w-215">
        <motion.div initial="hidden" animate="visible" variants={panelVariants}>
          <p className="text-xs font-medium text-emerald-400">
            Welcome to Qelvian AI
          </p>

          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">
            Create your workspace
          </h1>

          <p className="mt-2 text-sm text-zinc-400">
            A workspace connects your team and AI agents to a single GitHub repository.
          </p>
        </motion.div>

        <OnboardingProgress activeStep={creatingWorkspace ? 3 : activeStep} />

        <AnimatePresence mode="wait">
          {!creatingWorkspace ? (
            <motion.div
              key="onboarding"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.3 }}
              className="space-y-5"
            >
              <section className="rounded-2xl border border-white/8 bg-[#0d0d0f] p-5 shadow-[0_8px_40px_rgba(0,0,0,0.25)] sm:p-7">
                <div className="mb-6 flex items-start gap-3">
                  <StepNumber number={1} />

                  <div>
                    <h2 className="text-sm font-semibold text-zinc-100">Workspace details</h2>

                    <p className="mt-1 text-xs text-zinc-500">
                      Give your workspace a name and an identity.
                    </p>
                  </div>
                </div>

                <div className="grid gap-6 sm:grid-cols-[150px_1fr]">
                  <div className="flex flex-col items-center gap-2">
                    <motion.div
                      key={logoPreview || selectedIcon}
                      initial={{ scale: 0.75, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{
                        type: "spring",
                        stiffness: 300,
                        damping: 18,
                      }}
                      className="flex h-20 w-20 items-center justify-center overflow-hiddeborder-emerald-400/20 bg-emerald-400/10 shadow-[0_0_30px_rgba(16,185,129,0.08)]"
                    >
                      {logoPreview ? (
                        <img
                          src={logoPreview}
                          alt="Workspace logo"
                          className="h-full w-full object-cover"
                        />
                      ) : selectedIconData ? (
                        <selectedIconData.Icon className="h-8 w-8 text-emerald-400" />
                      ) : null}
                    </motion.div>

                    <p className="max-w-35 truncate text-xs text-slate-500">
                      {workspaceName || "Your workspace"}
                    </p>
                  </div>

                  <div className="min-w-0 space-y-5">
                    <div>
                      <label className="text-xs font-medium">
                        Workspace name
                      </label>

                      <input
                        value={workspaceName}
                        onChange={(e) =>
                          setWorkspaceName(e.target.value.slice(0, 48))
                        }
                        maxLength={48}
                        placeholder="e.g. Qelvian Development"
                        className="mt-2 h-11 w-full rounded-lg border border-white/10 bg-[#080809] px-3 text-sm text-white placeholder:text-zinc-600 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/10"
                      />

                      <p className="mt-1 text-[11px] text-slate-400">
                        Usually your product or project name.
                        <span className="float-right">
                          {workspaceName.length}/48
                        </span>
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
                              setSelectedIcon(id);
                              setLogoFile(null);
                            }}
                            className={`flex h-12 items-center justify-center rounded-lg border transition-all duration-200 ${
                              selectedIcon === id && !logoPreview
                                ? "border-emerald-400/50 bg-emerald-400/10 text-emerald-400 ring-2 ring-emerald-400/10"
                                : "border-white/8 bg-[#111113] text-zinc-500 hover:border-emerald-400/30 hover:bg-emerald-400/5 hover:text-emerald-400"
                            }`}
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
                            <p className="truncate text-xs font-medium">
                              {logoFile
                                ? logoFile.name
                                : "Upload your own logo"}
                            </p>

                            <p className="mt-1 text-[10px] text-slate-400">
                              PNG, JPG or WebP up to 1 MB.
                            </p>
                          </div>
                        </div>

                        <span className="shrink-0 rounded-lg border border-white/10 bg-white/4 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-emerald-400/30 hover:bg-emerald-400/10 hover:text-emerald-400">
                          Browse
                        </span>

                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];

                            if (file) {
                              setLogoFile(file);
                            }
                          }}
                        />
                      </label>

                      {logoPreview && (
                        <button
                          type="button"
                          onClick={() => {
                            setLogoFile(null);
                            setLogoStorageId(undefined);
                          }}
                          className="mt-2 flex items-center gap-1 text-xs text-red-500"
                        >
                          <X className="h-3 w-3" />
                          Remove custom logo
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200/10 bg-[#0D0D0F] p-5 shadow-sm sm:p-7">
                <div className="mb-5 flex items-start gap-3">
                  <StepNumber number={2} />

                  <div>
                    <h2 className="text-sm font-semibold">GitHub repository</h2>

                    <p className="mt-1 text-xs text-slate-500">
                      Each workspace is linked to one repository. AI agents work
                      on this project.
                    </p>
                  </div>
                </div>

                {!connected ? (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-[#080809] px-4 py-9 text-center">
                    <motion.div
                      animate={{ y: [0, -5, 0] }}
                      transition={{
                        duration: 2.2,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                      className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-white/4 text-zinc-300 shadow-sm"
                    >
                      <GitBranch className="h-6 w-6" />
                    </motion.div>

                    <h3 className="text-sm font-semibold">
                      Connect your GitHub account
                    </h3>

                    <p className="mt-2 max-w-sm text-xs leading-5 text-slate-500">
                      Qelvian agents need access to the repository they work on.
                      You can pick it right after connecting.
                    </p>

                    <motion.button
                      whileHover={{ scale: 1.04 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() =>
                        window.location.assign("/api/github/connect")
                      }
                      className="mt-5 inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-black shadow-[0_0_20px_rgba(16,185,129,0.15)] transition hover:bg-emerald-400"
                    >
                      <GitBranch className="h-4 w-4" />
                      Connect GitHub
                    </motion.button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/6 p-4">
                      <div className="flex items-center gap-3">
                        {githubAccount?.avatarUrl ? (
                          <img
                            src={githubAccount.avatarUrl}
                            alt=""
                            className="h-10 w-10 rounded-full"
                          />
                        ) : (
                          <GitBranch className="h-8 w-8" />
                        )}

                        <div>
                          <p className="text-xs font-semibold">
                            {githubAccount?.login}
                          </p>

                          <p className="mt-1 text-[11px] text-emerald-400">
                            GitHub successfully connected
                          </p>
                        </div>
                      </div>

                      <span className="flex items-center gap-1 text-xs font-medium text-emerald-400">
                        <Check className="h-4 w-4" />
                        Connected
                      </span>
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row">
                      <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                        <input
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Search repositories..."
                          className="h-10 w-full rounded-lg border border-white/10 bg-[#080809] pl-9 pr-3 text-xs text-white placeholder:text-zinc-600 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/10"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={loadRepositories}
                        className="flex h-10 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/3 px-3 text-xs text-zinc-300 transition hover:border-emerald-400/40 hover:bg-emerald-400/5"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${loadingRepositories ? "animate-spin" : ""}`}
                        />
                        Refresh
                      </button>
                    </div>

                    <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                      {loadingRepositories ? (
                        <div className="space-y-2 py-2">
                          {[1, 2, 3].map((item) => (
                            <div
                              key={item}
                              className="h-17 animate-pulse rounded-xl bg-white/4"
                            />
                          ))}
                        </div>
                      ) : filteredRepositories.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-white/10 py-8 text-center">
                          <FolderGit2 className="mx-auto h-6 w-6 text-slate-400" />

                          <p className="mt-2 text-xs text-slate-500">
                            No repositories found.
                          </p>
                        </div>
                      ) : (
                        <AnimatePresence>
                          {filteredRepositories.map((repo) => (
                            <motion.button
                              layout
                              key={repo.githubId}
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, x: -10 }}
                              whileHover={{ x: 3 }}
                              type="button"
                              onClick={async () => {
                                setError(null);

                                try {
                                  const response = await fetch(
                                    "/api/github/repositories/select",
                                    {
                                      method: "POST",
                                      headers: {
                                        "Content-Type": "application/json",
                                      },
                                      body: JSON.stringify({
                                        githubId: repo.githubId,
                                      }),
                                    },
                                  );

                                  const data = await response.json();

                                  if (!response.ok) {
                                    throw new Error(
                                      data.error ||
                                        "Repository selection failed.",
                                    );
                                  }

                                  setSelectedRepository(repo);
                                } catch (error) {
                                  setError(
                                    error instanceof Error
                                      ? error.message
                                      : "Could not save repository selection.",
                                  );
                                }
                              }}
                              className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition-all duration-200 ${
                                selectedRepository?.githubId === repo.githubId
                                  ? "border-emerald-500/40 bg-emerald-500/7 ring-1 ring-emerald-500/10"
                                  : "border-white/[0.07] bg-[#111113] hover:border-emerald-500/25 hover:bg-white/4"
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <FolderGit2 className="h-5 w-5 shrink-0 text-zinc-500" />

                                <div className="min-w-0">
                                  <p className="truncate text-xs font-semibold text-zinc-200">
                                    {repo.fullName}
                                  </p>

                                  <p className="mt-1 truncate text-[10px] text-zinc-500">
                                    {repo.description || "No description"}
                                  </p>
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-2">
                                {repo.isPrivate && (
                                  <Lock className="h-3.5 w-3.5 text-slate-400" />
                                )}

                                {selectedRepository?.githubId ===
                                  repo.githubId && (
                                  <motion.div
                                    initial={{ scale: 0 }}
                                    animate={{ scale: 1 }}
                                  >
                                    <Check className="h-5 w-5 text-blue-600" />
                                  </motion.div>
                                )}
                              </div>
                            </motion.button>
                          ))}
                        </AnimatePresence>
                      )}
                    </div>

                    {selectedRepository && (
                      <div className="rounded-lg bg-blue-50 p-3 text-xs text-blue-700">
                        Selected repository:{" "}
                        <strong>{selectedRepository.fullName}</strong>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.07] p-3 text-xs text-emerald-400"
                >
                  {error}
                </motion.div>
              )}

              <div className="flex items-center justify-between gap-3 pb-5">
                <p className="text-[11px] text-slate-400">
                  {connected
                    ? "Select a repository to continue."
                    : "Connect GitHub to continue."}
                </p>

                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.96 }}
                  disabled={
                    saving ||
                    !workspaceName.trim() ||
                    !connected ||
                    !selectedRepository
                  }
                  onClick={createWorkspace}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-3 text-xs font-semibold text-black shadow-[0_0_20px_rgba(16,185,129,0.12)] transition-all hover:bg-emerald-400 hover:shadow-[0_0_25px_rgba(16,185,129,0.2)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {saving ? "Creating..." : "Create workspace"}

                  {!saving && <ArrowRight className="h-4 w-4" />}
                </motion.button>
              </div>
            </motion.div>
          ) : (
            <WorkspacePreparation
              status={workspaceStatus}
              repository={selectedRepository}
              error={error}
            />
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}

function StepNumber({ number }: { number: number }) {
  return (
    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10 text-xs font-semibold text-emerald-400">
      {number}
    </div>
  );
}

function OnboardingProgress({ activeStep }: { activeStep: number }) {
  const steps = ["Workspace details", "Connect GitHub", "Select repository"];

  return (
    <div className="my-7 flex flex-wrap items-center gap-y-3">
      {steps.map((step, index) => {
        const number = index + 1;
        const active = activeStep >= number;

        return (
          <div key={step} className="flex items-center">
            <div className="flex items-center gap-2">
              <motion.div
                animate={{
                  backgroundColor: active ? "#10b981" : "#18181b",
                  color: active ? "#000000" : "#71717a",
                  scale: active ? 1.05 : 1,
                }}
                className="flex h-6 w-6 items-center justify-center rounded-full border border-white/10 text-[10px] font-semibold"
              >
                {active && number < activeStep ? (
                  <Check className="h-3 w-3" />
                ) : (
                  number
                )}
              </motion.div>

              <span
                className={`text-[11px] ${
                  active ? "font-medium text-zinc-200" : "text-zinc-600"
                }`}
              >
                {step}
              </span>
            </div>

            {index !== 2 && (
              <div className="mx-3 h-px w-7 bg-white/10 sm:w-12" />
            )}
          </div>
        );
      })}
    </div>
  );
}

function WorkspacePreparation({
  status,
  repository,
  error,
}: {
  status: string | null;
  repository: Repository | null;
  error: string | null;
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="overflow-hidden rounded-2xl border border-white/8 bg-[#0d0d0f] p-6 shadow-xl sm:p-9"
    >
      <div className="mx-auto max-w-lg text-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{
            duration: 3,
            repeat: Infinity,
            ease: "linear",
          }}
          className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-500/10"
        >
          <GitBranch className="h-7 w-7 text-emerald-400" />
        </motion.div>

        <h2 className="mt-5 text-lg font-semibold text-white">Preparing your workspace</h2>

        <p className="mt-2 text-xs text-zinc-500">
          Qelvian is preparing your repository and development environment.
        </p>

        <div className="mt-7 overflow-hidden rounded-full bg-slate-100">
          <motion.div
            initial={{ width: "0%" }}
            animate={{
              width: status === "ready" ? "100%" : "75%",
            }}
            transition={{ duration: 1.2 }}
            className="relative h-2 rounded-full bg-emerald-500"
          >
            <motion.div
              animate={{ x: ["-100%", "200%"] }}
              transition={{
                duration: 1.5,
                repeat: Infinity,
                ease: "linear",
              }}
              className="absolute inset-y-0 w-20 bg-linear-to-r from-transparent via-white/70 to-transparent"
            />
          </motion.div>
        </div>

        <div className="mt-5 rounded-xl border border-white/8 bg-[#080809] p-4 text-left">
          <p className="text-xs font-semibold text-zinc-200">{repository?.fullName}</p>

          <p className="mt-1 text-[11px] text-zinc-500">
            {status === "cloning"
              ? "Cloning repository..."
              : status === "ready"
                ? "Workspace ready."
                : status === "failed"
                  ? "Workspace preparation failed."
                  : "Starting workspace..."}
          </p>
        </div>

        {error && <p className="mt-4 text-xs text-red-600">{error}</p>}
      </div>
    </motion.section>
  );
}