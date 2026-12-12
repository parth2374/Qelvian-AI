"use client";

import { motion } from "framer-motion";
import { ArrowDown, Sparkles } from "lucide-react";


export default function Hero() {

    return (

        <section className="
            relative
            mx-auto
            max-w-5xl
            px-6
            pb-16
            pt-24
            text-center
        ">

            <motion.div
                initial={{
                    opacity: 0,
                    y: 20
                }}
                animate={{
                    opacity: 1,
                    y: 0
                }}
                transition={{
                    duration: 0.7
                }}
            >

                <div className="
                    mx-auto
                    mb-7
                    flex
                    w-fit
                    items-center
                    gap-2
                    rounded-full
                    border
                    border-white/[0.08]
                    bg-white/[0.03]
                    px-4
                    py-2
                    text-xs
                    text-zinc-400
                ">

                    <Sparkles
                        size={13}
                        className="text-zinc-300"
                    />

                    Your autonomous engineering workspace

                </div>


                <h1 className="
                    text-5xl
                    font-semibold
                    tracking-[-0.04em]
                    md:text-7xl
                ">

                    <span className="gradient-text">
                        Ship software.
                    </span>

                    <br />

                    <span className="text-zinc-400">
                        Without writing every line.
                    </span>

                </h1>


                <p className="
                    mx-auto
                    mt-7
                    max-w-2xl
                    text-base
                    leading-7
                    text-zinc-500
                    md:text-lg
                ">

                    Give your repository and describe what
                    needs to be built. Your autonomous
                    software engineer investigates the code,
                    implements the changes, tests them and
                    ships the result.

                </p>


                <motion.div
                    animate={{
                        y: [0, 6, 0]
                    }}
                    transition={{
                        duration: 2,
                        repeat: Infinity
                    }}
                    className="
                        mt-10
                        flex
                        justify-center
                        text-zinc-700
                    "
                >

                    <ArrowDown size={18} />

                </motion.div>

            </motion.div>

        </section>

    );

}