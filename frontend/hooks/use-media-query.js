"use client";

import { useEffect, useState } from "react";

// Returns null on the server / first render, then true or false.
export function useMediaQuery(query) {

    const [matches, setMatches] = useState(null);

    useEffect(() => {

        const media = window.matchMedia(query);
        const update = () => setMatches(media.matches);

        update();
        media.addEventListener("change", update);

        return () => media.removeEventListener("change", update);

    }, [query]);

    return matches;
}