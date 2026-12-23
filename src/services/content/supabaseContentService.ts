import { getSupabaseClient } from '../supabase/supabaseClient';
import { contentRepository } from './contentRepository';
import type { PageItem } from '../../types/page';
import type { ContentBlock } from '../../types/block';

interface CloudPageRow {
  slug: string;
  id: string;
  title: string;
  parent_id: string | null;
  icon: string | null;
  page_order: number | null;
  metadata: Record<string, unknown> | null;
  blocks: ContentBlock[] | null;
  updated_at: string;
}

const fetchedSlugsCache = new Map<string, number>();
const CACHE_TTL_MS = 10_000;

type CloudChangeListener = () => void;
const cloudChangeListeners = new Set<CloudChangeListener>();

export function subscribeCloudPagesChanged(listener: CloudChangeListener): () => void {
  cloudChangeListeners.add(listener);
  return () => {
    cloudChangeListeners.delete(listener);
  };
}

export function notifyCloudPagesChanged(): void {
  cloudChangeListeners.forEach((fn) => fn());
}

export async function fetchAllCloudPages(): Promise<PageItem[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  try {
    const { data, error } = await client
      .from('pages')
      .select('*')
      .order('page_order', { ascending: true })
      .returns<CloudPageRow[]>();

    if (error || !Array.isArray(data)) {
      return [];
    }

    const pages: PageItem[] = data.map((row) => {
      const base = contentRepository.getPageBySlug(row.slug);
      const merged: PageItem = {
        id: row.id || base?.id || `page-${row.slug}`,
        title: row.title || base?.title || row.slug,
        slug: row.slug,
        parentId: row.parent_id ?? base?.parentId ?? null,
        icon: row.icon ?? base?.icon ?? '',
        coverImage: base?.coverImage ?? null,
        order: row.page_order ?? base?.order ?? 99,
        metadata: {
          ...(base?.metadata || {}),
          ...((row.metadata as PageItem['metadata']) || {}),
          updatedAt: row.updated_at || new Date().toISOString(),
          isUnconfirmedMigration: false,
        },
        blocks: Array.isArray(row.blocks) ? row.blocks : base?.blocks || [],
      };
      contentRepository.registerPage(merged);
      fetchedSlugsCache.set(row.slug, Date.now());
      return merged;
    });

    return pages;
  } catch {
    return [];
  }
}

export async function fetchCloudPageBySlug(
  slug: string,
  forceRefresh = false
): Promise<PageItem | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const lastFetched = fetchedSlugsCache.get(slug) || 0;
  if (!forceRefresh && Date.now() - lastFetched < CACHE_TTL_MS) {
    return contentRepository.getPageBySlug(slug);
  }

  try {
    const { data, error } = await client
      .from('pages')
      .select('*')
      .eq('slug', slug)
      .maybeSingle<CloudPageRow>();

    if (error || !data) {
      return null;
    }

    const base = contentRepository.getPageBySlug(slug);
    const merged: PageItem = {
      id: data.id || base?.id || `page-${slug}`,
      title: data.title || base?.title || slug,
      slug: data.slug,
      parentId: data.parent_id ?? base?.parentId ?? null,
      icon: data.icon ?? base?.icon ?? '',
      coverImage: base?.coverImage ?? null,
      order: data.page_order ?? base?.order ?? 99,
      metadata: {
        ...(base?.metadata || {}),
        ...((data.metadata as PageItem['metadata']) || {}),
        updatedAt: data.updated_at || new Date().toISOString(),
        isUnconfirmedMigration: false,
      },
      blocks: Array.isArray(data.blocks) ? data.blocks : base?.blocks || [],
    };

    contentRepository.registerPage(merged);
    fetchedSlugsCache.set(slug, Date.now());
    return merged;
  } catch {
    return null;
  }
}

export async function saveCloudPage(
  page: PageItem
): Promise<{ ok: boolean; page?: PageItem; error?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: 'Supabase가 아직 연결되지 않았습니다.' };
  }

  const nowIso = new Date().toISOString();
  const updatedPage: PageItem = {
    ...page,
    metadata: {
      ...page.metadata,
      updatedAt: nowIso,
      isUnconfirmedMigration: false,
    },
  };

  try {
    const payload = {
      slug: updatedPage.slug,
      id: updatedPage.id,
      title: updatedPage.title,
      parent_id: updatedPage.parentId ?? null,
      icon: updatedPage.icon ?? '',
      page_order: updatedPage.order ?? 0,
      metadata: updatedPage.metadata || {},
      blocks: updatedPage.blocks || [],
      updated_at: nowIso,
    };

    const { error } = await client
      .from('pages')
      .upsert(payload, { onConflict: 'slug' });

    if (error) {
      return {
        ok: false,
        error: `저장 실패: ${error.message}`,
      };
    }

    contentRepository.registerPage(updatedPage);
    fetchedSlugsCache.set(updatedPage.slug, Date.now());
    notifyCloudPagesChanged();
    return { ok: true, page: updatedPage };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : '알 수 없는 저장 오류가 발생했습니다.',
    };
  }
}
