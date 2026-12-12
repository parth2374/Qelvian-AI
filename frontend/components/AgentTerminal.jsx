// "use client";

// import { motion } from "framer-motion";
// import {
//     Terminal,
//     Activity,
//     CheckCircle2,
//     Loader2
// } from "lucide-react";


// export default function AgentTerminal({
//     result,
//     loading,
//     events
// }) {

//     return (

//         <div className="
//             overflow-hidden
//             rounded-2xl
//             border
//             border-white/[0.08]
//             bg-[#080808]
//             shadow-[0_20px_80px_rgba(0,0,0,0.4)]
//         ">

//             {/* Terminal header */}

//             <div className="
//                 flex
//                 items-center
//                 justify-between
//                 border-b
//                 border-white/[0.06]
//                 px-5
//                 py-4
//             ">

//                 <div className="
//                     flex
//                     items-center
//                     gap-3
//                 ">

//                     <div className="
//                         flex
//                         h-8
//                         w-8
//                         items-center
//                         justify-center
//                         rounded-lg
//                         bg-white/[0.05]
//                     ">

//                         <Terminal size={14} />

//                     </div>


//                     <div>

//                         <div className="
//                             text-xs
//                             font-medium
//                             text-zinc-300
//                         ">
//                             Agent activity
//                         </div>

//                         <div className="
//                             text-[10px]
//                             text-zinc-700
//                         ">
//                             Autonomous execution stream
//                         </div>

//                     </div>

//                 </div>


//                 <div className="
//                     flex
//                     items-center
//                     gap-2
//                     text-[10px]
//                     uppercase
//                     tracking-wider
//                     text-zinc-600
//                 ">

//                     {loading ? (
//                         <>
//                             <Loader2
//                                 size={12}
//                                 className="animate-spin"
//                             />

//                             Running

//                         </>
//                     ) : (
//                         <>
//                             <CheckCircle2 size={12} />

//                             Idle

//                         </>
//                     )}

//                 </div>

//             </div>


//             {/* Terminal */}

//             <div className="
//                 min-h-[420px]
//                 overflow-auto
//                 p-6
//             ">

//                 {!result && !loading && (

//                     <div className="
//                         flex
//                         min-h-[360px]
//                         flex-col
//                         items-center
//                         justify-center
//                         text-center
//                     ">

//                         <Activity
//                             size={24}
//                             className="mb-4 text-zinc-800"
//                         />

//                         <p className="
//                             text-sm
//                             text-zinc-600
//                         ">
//                             Agent activity will appear here
//                         </p>

//                         <p className="
//                             mt-1
//                             text-xs
//                             text-zinc-800
//                         ">
//                             Start an engineering task to begin
//                         </p>

//                     </div>

//                 )}


//                 {result && (

//                     <motion.pre

//                         initial={{
//                             opacity: 0
//                         }}

//                         animate={{
//                             opacity: 1
//                         }}

//                         className="
//                             whitespace-pre-wrap
//                             font-mono
//                             text-xs
//                             leading-6
//                             text-zinc-400
//                         "
//                     >
//                         {result}
//                     </motion.pre>

//                 )}

//             </div>

//         </div>

//     );

// }


// function TerminalLine({
//     event,
//     active
// }) {

//     return (

//         <div className="
//             flex
//             gap-3
//         ">

//             <span className="
//                 text-zinc-700
//             ">
//                 →
//             </span>

//             <span className={
//                 active
//                     ? "text-white"
//                     : "text-zinc-600"
//             }>
//                 {event.message}
//             </span>

//         </div>

//     );

// }

"use client";

import { motion } from "framer-motion";
import {
    Terminal,
    Activity,
    CheckCircle2,
    Loader2
} from "lucide-react";


export default function AgentTerminal({
    events = [],
    result,
    loading
}) {

    return (

        <div className="
            overflow-hidden
            rounded-2xl
            border
            border-white/[0.08]
            bg-[#080808]
            shadow-[0_20px_80px_rgba(0,0,0,0.4)]
        ">

            {/* Terminal header */}

            <div className="
                flex
                items-center
                justify-between
                border-b
                border-white/[0.06]
                px-5
                py-4
            ">

                <div className="
                    flex
                    items-center
                    gap-3
                ">

                    <div className="
                        flex
                        h-8
                        w-8
                        items-center
                        justify-center
                        rounded-lg
                        bg-white/[0.05]
                    ">

                        <Terminal size={14} />

                    </div>


                    <div>

                        <div className="
                            text-xs
                            font-medium
                            text-zinc-300
                        ">
                            Agent activity
                        </div>

                        <div className="
                            text-[10px]
                            text-zinc-700
                        ">
                            Autonomous execution stream
                        </div>

                    </div>

                </div>


                <div className="
                    flex
                    items-center
                    gap-2
                    text-[10px]
                    uppercase
                    tracking-wider
                    text-zinc-600
                ">

                    {loading ? (
                        <>
                            <Loader2
                                size={12}
                                className="animate-spin"
                            />

                            Running
                        </>
                    ) : (
                        <>
                            <CheckCircle2 size={12} />

                            Idle
                        </>
                    )}

                </div>

            </div>


            {/* Terminal */}

            <div className="
                min-h-[420px]
                overflow-auto
                p-6
            ">

                {/* Empty state */}

                {events.length === 0 && !loading && (

                    <div className="
                        flex
                        min-h-[360px]
                        flex-col
                        items-center
                        justify-center
                        text-center
                    ">

                        <Activity
                            size={24}
                            className="mb-4 text-zinc-800"
                        />

                        <p className="
                            text-sm
                            text-zinc-600
                        ">
                            Agent activity will appear here
                        </p>

                        <p className="
                            mt-1
                            text-xs
                            text-zinc-800
                        ">
                            Start an engineering task to begin
                        </p>

                    </div>

                )}


                {/* Real agent events */}

                {events.length > 0 && (

                    <motion.div
                        initial={{
                            opacity: 0
                        }}
                        animate={{
                            opacity: 1
                        }}
                        className="
                            space-y-2
                            font-mono
                            text-xs
                            leading-6
                        "
                    >

                        {events.map((event, index) => (

                            <TerminalLine
                                key={
                                    `${event.timestamp || "event"}-${index}`
                                }
                                event={event}
                                active={
                                    loading &&
                                    index === events.length - 1
                                }
                            />

                        ))}

                    </motion.div>

                )}

            </div>

        </div>

    );

}


function TerminalLine({
    event,
    active
}) {

    return (

        <div className="
            flex
            items-baseline
            gap-3
            font-mono
            text-xs
            leading-6
        ">

            {/* Timestamp */}

            <span className="
                shrink-0
                text-zinc-700
            ">
                {event.timestamp || "--:--:--"}
            </span>


            {/* Stage */}

            <span className="
                w-24
                shrink-0
                text-zinc-600
            ">
                {event.stage || "system"}
            </span>


            {/* Message */}

            <span className={
                active
                    ? "text-white"
                    : "text-zinc-500"
            }>
                {event.message}
            </span>

        </div>

    );

}