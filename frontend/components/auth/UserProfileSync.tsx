"use client";

import { useEffect, useRef } from "react";
import { useUser } from "@clerk/nextjs";
import { useConvexAuth, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";

export default function UserProfileSync() {
  const { isLoaded, isSignedIn, user } = useUser();
  const { isAuthenticated } = useConvexAuth();

  const syncUser = useMutation(api.users.syncCurrentUser);
  const syncedUserId = useRef<string | null>(null);

  useEffect(() => {
    if (
      !isLoaded ||
      !isSignedIn ||
      !user ||
      !isAuthenticated
    ) {
      return;
    }

    const currentUser = user;

    if (syncedUserId.current === currentUser.id) {
      return;
    }

    let cancelled = false;

    async function syncProfile() {
      try {
        await syncUser({
          email:
            currentUser.primaryEmailAddress?.emailAddress ??
            currentUser.emailAddresses[0]?.emailAddress ??
            undefined,

          firstName: currentUser.firstName ?? undefined,
          lastName: currentUser.lastName ?? undefined,
          username: currentUser.username ?? undefined,
          imageUrl: currentUser.imageUrl ?? undefined,
        });

        if (!cancelled) {
          syncedUserId.current = currentUser.id;
        }
      } catch (error) {
        console.error(
          "Qelvian Convex profile sync failed:",
          error
        );
      }
    }

    void syncProfile();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, isAuthenticated, user, syncUser]);

  return null;
}