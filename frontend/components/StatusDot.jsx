export default function StatusDot({
    status = "idle"
}) {

    const colors = {
        idle: "bg-zinc-500",
        working: "bg-blue-400",
        success: "bg-emerald-400",
        error: "bg-red-400",
    };

    return (
        <span
            className={`
                relative flex h-2.5 w-2.5
                ${colors[status]}
                rounded-full
            `}
        >

            {status === "working" && (
                <span className="
                    absolute
                    inset-0
                    animate-ping
                    rounded-full
                    bg-blue-400
                    opacity-75
                " />
            )}

        </span>
    );
}