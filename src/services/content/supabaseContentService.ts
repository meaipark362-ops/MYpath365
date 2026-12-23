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
    return { ok: true, page: updatedPage };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : '알 수 없는 저장 오류가 발생했습니다.',
    };
  }
}
