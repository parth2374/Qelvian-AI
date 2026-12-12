"use client";

import { motion } from "framer-motion";
import {
    Activity,
    // Github,
    Settings,
    Sparkles
} from "lucide-react";

import StatusDot from "./StatusDot";


export default function Header() {

    return (

        <header className="
            sticky
            top-0
            z-50
            border-b
            border-white/[0.06]
            bg-black/60
            backdrop-blur-2xl
        ">

            <div className="
                mx-auto
                flex
                h-16
                max-w-[1500px]
                items-center
                justify-between
                px-6
            ">

                {/* Brand */}

                <div className="flex items-center gap-3">

                    <motion.div
                        whileHover={{
                            scale: 1.05,
                            rotate: 5
                        }}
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
                            shadow-[0_0_30px_rgba(255,255,255,0.05)]
                        "
                    >

                        <Sparkles
                            size={17}
                            className="text-white"
                        />

                    </motion.div>


                    <div>

                        <div className="
                            text-sm
                            font-semibold
                            tracking-tight
                        ">
                            Autonomous
                        </div>

                        <div className="
                            text-[10px]
                            uppercase
                            tracking-[0.25em]
                            text-zinc-600
                        ">
                            Software Engineer
                        </div>

                    </div>

                </div>


                {/* Navigation */}

                <nav className="
                    hidden
                    items-center
                    gap-1
                    md:flex
                ">

                    <NavItem
                        icon={<Activity size={15} />}
                        text="Activity"
                    />

                    <NavItem
                        icon={<Activity size={15} />}
                        text="Repositories"
                    />

                    <NavItem
                        icon={<Settings size={15} />}
                        text="Settings"
                    />

                </nav>


                {/* Status */}

                <div className="
                    flex
                    items-center
                    gap-2
                    rounded-full
                    border
                    border-white/[0.07]
                    bg-white/[0.03]
                    px-3
                    py-1.5
                ">

                    <StatusDot status="success" />

                    <span className="
                        text-xs
                        text-zinc-400
                    ">
                        System operational
                    </span>

                </div>

            </div>

        </header>

    );
}


function NavItem({
    icon,
    text
}) {

    return (

        <button className="
            flex
            items-center
            gap-2
            rounded-lg
            px-3
            py-2
            text-xs
            text-zinc-500
            transition
            hover:bg-white/[0.05]
            hover:text-white
        ">

            {icon}

            {text}

        </button>

    );

}