"use client";

import { useEffect } from "react";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAppStore } from "@/lib/store";
import type { Location } from "@/lib/types";

export function useLocations(): Location[] {
  const { locations, setLocations } = useAppStore();

  useEffect(() => {
    const q = query(collection(db, "destinations"), orderBy("createdAt", "desc"));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const docs = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Location[];
        setLocations(docs);
      },
      (err) => {
        console.error("Firestore listener error:", err);
      }
    );

    return () => unsubscribe();
  }, [setLocations]);

  return locations;
}
