import { useEffect, useState, useCallback } from "react";
import {
  Announcement,
  createAnnouncement as createAnnouncementApi,
  deleteAnnouncementApi,
  fetchAnnouncements as fetchAnnouncementsApi,
  updateAnnouncement as updateAnnouncementApi,
} from "./api";

const EVENT = "bwest:announcements-changed";

async function loadAnnouncements() {
  return fetchAnnouncementsApi();
}

async function addAnnouncement(payload: Omit<Announcement, "id" | "createdAt">) {
  const created = await createAnnouncementApi(payload);
  window.dispatchEvent(new CustomEvent(EVENT));
  return created;
}

async function toggleAnnouncementPinned(id: string, pinned: boolean) {
  const updated = await updateAnnouncementApi(id, { pinned });
  window.dispatchEvent(new CustomEvent(EVENT));
  return updated;
}

async function removeAnnouncement(id: string) {
  await deleteAnnouncementApi(id);
  window.dispatchEvent(new CustomEvent(EVENT));
}

export function useAnnouncements() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const results = await loadAnnouncements();
      setItems(results);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const handleUpdate = () => void refresh();
    window.addEventListener(EVENT, handleUpdate);
    return () => window.removeEventListener(EVENT, handleUpdate);
  }, [refresh]);

  const add = useCallback(async (payload: Omit<Announcement, "id" | "createdAt">) => {
    const announcement = await addAnnouncement(payload);
    setItems((current) => [announcement, ...current]);
    return announcement;
  }, []);

  const remove = useCallback(async (id: string) => {
    await removeAnnouncement(id);
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const togglePin = useCallback(async (id: string) => {
    setItems((current) => {
      const currentItem = current.find((item) => item.id === id);
      if (!currentItem) return current;
      return current.map((item) =>
        item.id === id ? { ...item, pinned: !item.pinned } : item,
      );
    });
    const existing = items.find((item) => item.id === id);
    if (!existing) return;
    const updated = await toggleAnnouncementPinned(id, !existing.pinned);
    setItems((current) => current.map((item) => (item.id === id ? updated : item)));
  }, [items]);

  return { items, loading, add, remove, togglePin, refresh };
}

export function canPostAnnouncements(role: string): boolean {
  return role === "admin" || role === "registrar" || role === "faculty" || role === "finance";
}

export function visibleTo(a: Announcement, role: string): boolean {
  return a.audience === "all" || a.audience === role;
}
