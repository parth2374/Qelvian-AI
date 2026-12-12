// "use client";

// import {
//     Activity,
//     FolderGit2,
//     History,
//     LayoutDashboard,
//     Plus,
//     Settings,
//     Sparkles,
//     TerminalSquare
// } from "lucide-react";

// export default function AppShell({
//     children
// }) {

//     return (

//         <div className="
//             min-h-screen
//             bg-[#050505]
//             text-white
//         ">

//             {/* ------------------------------------------------ */}
//             {/* Top navigation */}
//             {/* ------------------------------------------------ */}

//             <header className="
//                 fixed
//                 inset-x-0
//                 top-0
//                 z-50
//                 h-16
//                 border-b
//                 border-white/[0.06]
//                 bg-[#050505]/85
//                 backdrop-blur-2xl
//             ">

//                 <div className="
//                     flex
//                     h-full
//                     items-center
//                     justify-between
//                     px-5
//                     lg:px-6
//                 ">

//                     {/* Brand */}

//                     <div className="
//                         flex
//                         items-center
//                         gap-3
//                     ">

//                         <div className="
//                             flex
//                             h-9
//                             w-9
//                             items-center
//                             justify-center
//                             rounded-xl
//                             border
//                             border-white/10
//                             bg-white/[0.05]
//                         ">

//                             <Sparkles
//                                 size={16}
//                                 className="text-white"
//                             />

//                         </div>

//                         <div>

//                             <div className="
//                                 text-sm
//                                 font-semibold
//                                 tracking-tight
//                             ">
//                                 ASE
//                             </div>

//                             <div className="
//                                 hidden
//                                 text-[9px]
//                                 uppercase
//                                 tracking-[0.22em]
//                                 text-zinc-600
//                                 sm:block
//                             ">
//                                 Autonomous Software Engineer
//                             </div>

//                         </div>

//                     </div>

//                     {/* Desktop navigation */}

//                     <nav className="
//                         hidden
//                         items-center
//                         gap-1
//                         md:flex
//                     ">

//                         <TopNavItem
//                             icon={<LayoutDashboard size={14} />}
//                             label="Workspace"
//                             active
//                         />

//                         <TopNavItem
//                             icon={<FolderGit2 size={14} />}
//                             label="Projects"
//                         />

//                         <TopNavItem
//                             icon={<History size={14} />}
//                             label="Runs"
//                         />

//                         <TopNavItem
//                             icon={<TerminalSquare size={14} />}
//                             label="Docs"
//                         />

//                     </nav>

//                     {/* Right side */}

//                     <div className="
//                         flex
//                         items-center
//                         gap-3
//                     ">

//                         <div className="
//                             hidden
//                             items-center
//                             gap-2
//                             rounded-full
//                             border
//                             border-emerald-500/15
//                             bg-emerald-500/[0.05]
//                             px-3
//                             py-1.5
//                             sm:flex
//                         ">

//                             <span className="
//                                 h-1.5
//                                 w-1.5
//                                 rounded-full
//                                 bg-emerald-400
//                                 shadow-[0_0_8px_rgba(52,211,153,0.8)]
//                             " />

//                             <span className="
//                                 text-[10px]
//                                 text-emerald-400/80
//                             ">
//                                 Connected
//                             </span>

//                         </div>

//                         <button
//                             type="button"
//                             className="
//                                 flex
//                                 h-9
//                                 w-9
//                                 items-center
//                                 justify-center
//                                 rounded-lg
//                                 border
//                                 border-white/[0.06]
//                                 text-zinc-500
//                                 transition
//                                 hover:bg-white/[0.05]
//                                 hover:text-white
//                             "
//                             aria-label="Settings"
//                         >

//                             <Settings size={15} />

//                         </button>

//                     </div>

//                 </div>

//             </header>

//             {/* ------------------------------------------------ */}
//             {/* Sidebar */}
//             {/* ------------------------------------------------ */}

//             <aside className="
//                 fixed
//                 bottom-0
//                 left-0
//                 top-16
//                 z-40
//                 hidden
//                 w-[240px]
//                 border-r
//                 border-white/[0.06]
//                 bg-[#060606]
//                 lg:flex
//                 lg:flex-col
//             ">

//                 <div className="
//                     flex-1
//                     overflow-y-auto
//                     p-4
//                 ">

//                     {/* New task */}

//                     <button className="
//                         flex
//                         w-full
//                         items-center
//                         justify-center
//                         gap-2
//                         rounded-xl
//                         bg-white
//                         px-4
//                         py-2.5
//                         text-xs
//                         font-medium
//                         text-black
//                         transition
//                         hover:bg-zinc-200
//                     ">

//                         <Plus size={14} />

//                         New task

//                     </button>

//                     {/* Workspace */}

//                     <SidebarSection
//                         title="Workspace"
//                     >

//                         <SidebarItem
//                             icon={<LayoutDashboard size={14} />}
//                             label="Overview"
//                             active
//                         />

//                         <SidebarItem
//                             icon={<Activity size={14} />}
//                             label="Agent activity"
//                         />

//                     </SidebarSection>

//                     {/* Projects */}

//                     <SidebarSection
//                         title="Projects"
//                     >

//                         <SidebarItem
//                             icon={<FolderGit2 size={14} />}
//                             label="Amazon Clone"
//                         />

//                         <SidebarItem
//                             icon={<FolderGit2 size={14} />}
//                             label="Portfolio"
//                         />

//                     </SidebarSection>

//                     {/* Runs */}

//                     <SidebarSection
//                         title="Recent runs"
//                     >

//                         <SidebarItem
//                             icon={<History size={14} />}
//                             label="No runs yet"
//                             muted
//                         />

//                     </SidebarSection>

//                 </div>

//                 {/* Sidebar footer */}

//                 <div className="
//                     border-t
//                     border-white/[0.06]
//                     p-4
//                 ">

//                     <button className="
//                         flex
//                         w-full
//                         items-center
//                         gap-3
//                         rounded-lg
//                         px-3
//                         py-2
//                         text-xs
//                         text-zinc-500
//                         transition
//                         hover:bg-white/[0.04]
//                         hover:text-white
//                     ">

//                         <Settings size={14} />

//                         Settings

//                     </button>

//                 </div>

//             </aside>

//             {/* ------------------------------------------------ */}
//             {/* Main */}
//             {/* ------------------------------------------------ */}

//             <main className="
//                 min-h-screen
//                 pt-16
//                 lg:pl-[240px]
//             ">

//                 {children}

//             </main>

//         </div>

//     );

// }

// /* ========================================================== */
// /* Top navigation item */
// /* ========================================================== */

// function TopNavItem({
//     icon,
//     label,
//     active = false
// }) {

//     return (

//         <button
//             type="button"
//             className={`
//                 flex
//                 items-center
//                 gap-2
//                 rounded-lg
//                 px-3
//                 py-2
//                 text-xs
//                 transition
//                 ${
//                     active
//                         ? "bg-white/[0.07] text-white"
//                         : "text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200"
//                 }
//             `}
//         >

//             {icon}

//             {label}

//         </button>

//     );

// }

// /* ========================================================== */
// /* Sidebar section */
// /* ========================================================== */

// function SidebarSection({
//     title,
//     children
// }) {

//     return (

//         <div className="mt-7 first:mt-6">

//             <div className="
//                 mb-2
//                 px-2
//                 text-[9px]
//                 font-medium
//                 uppercase
//                 tracking-[0.18em]
//                 text-zinc-700
//             ">
//                 {title}
//             </div>

//             <div className="
//                 space-y-0.5
//             ">
//                 {children}
//             </div>

//         </div>

//     );

// }

// /* ========================================================== */
// /* Sidebar item */
// /* ========================================================== */

// function SidebarItem({
//     icon,
//     label,
//     active = false,
//     muted = false
// }) {

//     return (

//         <button
//             type="button"
//             className={`
//                 flex
//                 w-full
//                 items-center
//                 gap-3
//                 rounded-lg
//                 px-3
//                 py-2.5
//                 text-left
//                 text-xs
//                 transition
//                 ${
//                     active
//                         ? "bg-white/[0.07] text-white"
//                         : muted
//                             ? "text-zinc-700"
//                             : "text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200"
//                 }
//             `}
//         >

//             <span className="
//                 shrink-0
//             ">
//                 {icon}
//             </span>

//             <span className="
//                 truncate
//             ">
//                 {label}
//             </span>

//             {active && (

//                 <span className="
//                     ml-auto
//                     h-1.5
//                     w-1.5
//                     rounded-full
//                     bg-white
//                 " />

//             )}

//         </button>

//     );

// }

"use client";

import {
  Activity,
  FolderGit2,
  History,
  LayoutDashboard,
  Plus,
  Settings,
  Sparkles,
  TerminalSquare,
} from "lucide-react";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";

export default function AppShell({ children }) {
  const workspace = useQuery(api.workspaces.getActiveWorkspace);

  return (
    <div
      className="
            min-h-screen
            bg-[#050505]
            text-white
        "
    >
      {/* ------------------------------------------------ */}
      {/* Top navigation */}
      {/* ------------------------------------------------ */}

      <header
        className="
                fixed
                inset-x-0
                top-0
                z-50
                h-16
                border-b
                border-white/[0.06]
                bg-[#050505]/85
                backdrop-blur-2xl
            "
      >
        <div
          className="
                    flex
                    h-full
                    items-center
                    justify-between
                    px-5
                    lg:px-6
                "
        >
          {/* Brand */}

          <div
            className="
                        flex
                        items-center
                        gap-3
                    "
          >
            <div
              className="
                            flex
                            h-9
                            w-9
                            items-center
                            justify-center
                            rounded-xl
                            border
                            border-white/10
                            bg-white/[0.05]
                        "
            >
              <Sparkles size={16} className="text-white" />
            </div>

            <div>
              <div
                className="
                                text-sm
                                font-semibold
                                tracking-tight
                            "
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-white/[0.05]">
                    {workspace?.logoUrl ? (
                      <img
                        src={workspace.logoUrl}
                        alt={workspace.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Sparkles size={16} className="text-white" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="max-w-[180px] truncate text-sm font-semibold tracking-tight">
                      {workspace?.name || "Qelvian AI"}
                    </div>

                    <div className="hidden text-[9px] uppercase tracking-[0.22em] text-zinc-600 sm:block">
                      Autonomous Software Engineer
                    </div>
                  </div>
                </div>
              </div>

              <div
                className="
                                hidden
                                text-[9px]
                                uppercase
                                tracking-[0.22em]
                                text-zinc-600
                                sm:block
                            "
              >
                Autonomous Software Engineer
              </div>
            </div>
          </div>

          {/* Desktop navigation */}

          <nav
            className="
                        hidden
                        items-center
                        gap-1
                        md:flex
                    "
          >
            <TopNavItem
              icon={<LayoutDashboard size={14} />}
              label="Workspace"
              active
            />

            <TopNavItem icon={<FolderGit2 size={14} />} label="Projects" />

            <TopNavItem icon={<History size={14} />} label="Runs" />

            <TopNavItem icon={<TerminalSquare size={14} />} label="Docs" />
          </nav>

          {/* Right side */}

          <div
            className="
                        flex
                        items-center
                        gap-3
                    "
          >
            <div
              className="
                            hidden
                            items-center
                            gap-2
                            rounded-full
                            border
                            border-emerald-500/15
                            bg-emerald-500/[0.05]
                            px-3
                            py-1.5
                            sm:flex
                        "
            >
              <span
                className="
                                h-1.5
                                w-1.5
                                rounded-full
                                bg-emerald-400
                                shadow-[0_0_8px_rgba(52,211,153,0.8)]
                            "
              />

              <span
                className="
                                text-[10px]
                                text-emerald-400/80
                            "
              >
                Connected
              </span>
            </div>

            <button
              type="button"
              className="
                                flex
                                h-9
                                w-9
                                items-center
                                justify-center
                                rounded-lg
                                border
                                border-white/[0.06]
                                text-zinc-500
                                transition
                                hover:bg-white/[0.05]
                                hover:text-white
                            "
              aria-label="Settings"
            >
              <Settings size={15} />
            </button>
          </div>
        </div>
      </header>

      {/* ------------------------------------------------ */}
      {/* Sidebar */}
      {/* ------------------------------------------------ */}

      <aside
        className="
                fixed
                bottom-0
                left-0
                top-16
                z-40
                hidden
                w-[240px]
                border-r
                border-white/[0.06]
                bg-[#060606]
                lg:flex
                lg:flex-col
            "
      >
        <div
          className="
                    flex-1
                    overflow-y-auto
                    p-4
                "
        >
          {/* New task */}

          <button
            className="
                        flex
                        w-full
                        items-center
                        justify-center
                        gap-2
                        rounded-xl
                        bg-white
                        px-4
                        py-2.5
                        text-xs
                        font-medium
                        text-black
                        transition
                        hover:bg-zinc-200
                    "
          >
            <Plus size={14} />
            New task
          </button>

          {/* Workspace */}

          <SidebarSection title="Workspace">
            <SidebarItem
              icon={<LayoutDashboard size={14} />}
              label="Overview"
              active
            />

            <SidebarItem icon={<Activity size={14} />} label="Agent activity" />
          </SidebarSection>

          {/* Projects */}

          <SidebarSection title="Projects">
            <SidebarItem icon={<FolderGit2 size={14} />} label="Amazon Clone" />

            <SidebarItem icon={<FolderGit2 size={14} />} label="Portfolio" />
          </SidebarSection>

          {/* Runs */}

          <SidebarSection title="Recent runs">
            <SidebarItem
              icon={<History size={14} />}
              label="No runs yet"
              muted
            />
          </SidebarSection>
        </div>

        {/* Sidebar footer */}

        <div
          className="
                    border-t
                    border-white/[0.06]
                    p-4
                "
        >
          <button
            className="
                        flex
                        w-full
                        items-center
                        gap-3
                        rounded-lg
                        px-3
                        py-2
                        text-xs
                        text-zinc-500
                        transition
                        hover:bg-white/[0.04]
                        hover:text-white
                    "
          >
            <Settings size={14} />
            Settings
          </button>
        </div>
      </aside>

      {/* ------------------------------------------------ */}
      {/* Main */}
      {/* ------------------------------------------------ */}

      <main
        className="
                min-h-screen
                pt-16
                lg:pl-[240px]
            "
      >
        {children}
      </main>
    </div>
  );
}

/* ========================================================== */
/* Top navigation item */
/* ========================================================== */

function TopNavItem({ icon, label, active = false }) {
  return (
    <button
      type="button"
      className={`
                flex
                items-center
                gap-2
                rounded-lg
                px-3
                py-2
                text-xs
                transition
                ${
                  active
                    ? "bg-white/[0.07] text-white"
                    : "text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200"
                }
            `}
    >
      {icon}

      {label}
    </button>
  );
}

/* ========================================================== */
/* Sidebar section */
/* ========================================================== */

function SidebarSection({ title, children }) {
  return (
    <div className="mt-7 first:mt-6">
      <div
        className="
                mb-2
                px-2
                text-[9px]
                font-medium
                uppercase
                tracking-[0.18em]
                text-zinc-700
            "
      >
        {title}
      </div>

      <div
        className="
                space-y-0.5
            "
      >
        {children}
      </div>
    </div>
  );
}

/* ========================================================== */
/* Sidebar item */
/* ========================================================== */

function SidebarItem({ icon, label, active = false, muted = false }) {
  return (
    <button
      type="button"
      className={`
                flex
                w-full
                items-center
                gap-3
                rounded-lg
                px-3
                py-2.5
                text-left
                text-xs
                transition
                ${
                  active
                    ? "bg-white/[0.07] text-white"
                    : muted
                      ? "text-zinc-700"
                      : "text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200"
                }
            `}
    >
      <span
        className="
                shrink-0
            "
      >
        {icon}
      </span>

      <span
        className="
                truncate
            "
      >
        {label}
      </span>

      {active && (
        <span
          className="
                    ml-auto
                    h-1.5
                    w-1.5
                    rounded-full
                    bg-white
                "
        />
      )}
    </button>
  );
}
