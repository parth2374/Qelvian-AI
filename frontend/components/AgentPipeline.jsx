"use client";

import {
    Search,
    Code2,
    TestTube2,
    GitCommitHorizontal
} from "lucide-react";


const stages = [
    {
        id: "analyze",
        label: "Analyze",
        icon: Search
    },
    {
        id: "build",
        label: "Build",
        icon: Code2
    },
    {
        id: "test",
        label: "Test",
        icon: TestTube2
    },
    {
        id: "ship",
        label: "Ship",
        icon: GitCommitHorizontal
    }
];


export default function AgentPipeline({
    activeStage = "analyze"
}) {

    return (

        <div className="
            grid
            grid-cols-4
            gap-2
        ">

            {stages.map((stage, index) => {

                const Icon = stage.icon;

                const active =
                    stage.id === activeStage;


                return (

                    <div
                        key={stage.id}
                        className={`
                            relative
                            rounded-xl
                            border
                            p-4
                            transition
                            ${
                                active
                                    ? "border-white/20 bg-white/[0.06]"
                                    : "border-white/[0.05] bg-white/[0.015]"
                            }
                        `}
                    >

                        <Icon
                            size={16}
                            className={
                                active
                                    ? "text-white"
                                    : "text-zinc-700"
                            }
                        />

                        <div className={`
                            mt-3
                            text-xs
                            ${
                                active
                                    ? "text-zinc-200"
                                    : "text-zinc-700"
                            }
                        `}>
                            {stage.label}
                        </div>


                        {active && (

                            <div className="
                                absolute
                                bottom-0
                                left-3
                                right-3
                                h-px
                                bg-white
                                shadow-[0_0_10px_white]
                            " />

                        )}

                    </div>

                );

            })}

        </div>

    );

}