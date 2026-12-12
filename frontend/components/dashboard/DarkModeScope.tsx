"use client";

import { useLayoutEffect } from "react";

export default function DarkModeScope() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const hadDark = root.classList.contains("dark");

    root.classList.add("dark");
    root.style.colorScheme = "dark";

    return () => {
      if (!hadDark) root.classList.remove("dark");
      root.style.removeProperty("color-scheme");
    };
  }, []);

  return null;
}