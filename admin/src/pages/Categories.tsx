import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import type { Category, Subcategory } from '../types';
import { Badge, Button, EmptyState, Field, Modal, PageHeader, Spinner, TextArea, TextInput, Toggle } from '../components/ui';
import { UploadImageButton } from '../components/ImageUpload';
import { PERM } from '../lib/permissions';
import { useCan } from '../lib/permission-context';
import { adminImageUrl } from '../lib/imageUrl';
import {
  Plus, LayoutGrid, Pencil, Trash2, ChevronUp, ChevronDown, Layers, Eye, EyeOff, Search, X, ChevronRight, Check,
} from 'lucide-react';

/* ── Form model ──────────────────────────────────────────────────────────── */

interface CategoryForm {
  name: string;
  nameBn: string;
  slug: string;
  description: string;
  descriptionBn: string;
  tagline: string;
  taglineBn: string;
  brand: string;
  image: string;
  heroImage: string;
  gridImage: string;
  badge: string;
  accentColor: string;
  isActive: boolean;
}

const emptyCategoryForm: CategoryForm = {
  name: '',
  nameBn: '',
  slug: '',
  description: '',
  descriptionBn: '',
  tagline: '',
  taglineBn: '',
  brand: '',
  image: '',
  heroImage: '',
  gridImage: '',
  badge: '',
  accentColor: '#D8232A',
  isActive: true,
};

function fromCategory(c: Category): CategoryForm {
  return {
    name: c.name,
    nameBn: c.nameBn ?? '',
    slug: c.slug,
    description: c.description ?? '',
    descriptionBn: c.descriptionBn ?? '',
    tagline: c.tagline ?? '',
    taglineBn: c.taglineBn ?? '',
    brand: c.brand ?? '',
    image: c.image ?? '',
    heroImage: c.heroImage ?? '',
    gridImage: c.gridImage ?? '',
    badge: c.badge ?? '',
    accentColor: c.accentColor || '#D8232A',
    isActive: c.isActive,
  };
}

/** Same rule the API uses, so the preview matches what gets saved. */
const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 60);

function categoryPayload(f: CategoryForm): Record<string, unknown> {
  const body: Record<string, unknown> = {
    name: f.name.trim(),
    nameBn: f.nameBn.trim() || null,
    description: f.description.trim(),
    descriptionBn: f.descriptionBn.trim() || null,
    tagline: f.tagline.trim(),
    taglineBn: f.taglineBn.trim() || null,
    brand: f.brand.trim() || f.name.trim(),
    image: f.image.trim() || null,
    heroImage: f.heroImage.trim() || null,
    gridImage: f.gridImage.trim() || null,
    badge: f.badge.trim(),
    accentColor: f.accentColor,
    isActive: f.isActive,
  };
  // Blank slug → the API derives it from the name (create) or keeps it (edit).
  if (f.slug.trim()) body.slug = f.slug.trim();
  return body;
}

const errMsg = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);
const bySort = <T extends { sortOrder: number; name: string }>(a: T, b: T) =>
  a.sortOrder - b.sortOrder || a.name.localeCompare(b.name);

/* ── Small pieces ────────────────────────────────────────────────────────── */

/** One picture slot: preview, upload, paste-a-path, clear. */
function ImageSlot({ label, hint, value, fallback, onChange }: {
  label: string;
  hint?: string;
  value: string;
  /** Shown faded when empty, to make clear what the storefront falls back to. */
  fallback?: string;
  onChange: (url: string) => void;
}) {
  const shown = value || fallback || '';
  return (
    <div>
      <span className="block text-[11px] font-bold uppercase tracking-wide text-neutral-500 mb-1">{label}</span>
      <div className="flex items-start gap-3">
        <div className="w-20 h-20 rounded-xl border border-neutral-200 bg-neutral-50 overflow-hidden shrink-0 flex items-center justify-center">
          {shown ? (
            <img src={adminImageUrl(shown)} alt="" className={`w-full h-full object-cover ${value ? '' : 'opacity-40'}`} />
          ) : (
            <span className="text-[10px] text-neutral-400">No picture</span>
          )}
        </div>
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center gap-2">
            <UploadImageButton onUploaded={onChange} label={value ? 'Replace' : 'Upload picture'} />
            {value && (
              <button type="button" onClick={() => onChange('')} className="text-xs font-bold text-neutral-400 hover:text-red-600 cursor-pointer">
                Remove
              </button>
            )}
          </div>
          <TextInput value={value} onChange={(e) => onChange(e.target.value)} placeholder="…or paste an image path / URL" />
        </div>
      </div>
      {hint && <span className="block text-[10px] text-neutral-400 mt-1">{hint}</span>}
    </div>
  );
}

/** Inline "type a name, press Enter" subcategory adder. */
function QuickAddSub({ onAdd }: { onAdd: (name: string) => Promise<boolean> }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    const n = name.trim();
    if (!n || busy) return;
    setBusy(true);
    if (await onAdd(n)) setName('');
    setBusy(false);
  };
  return (
    <div className="inline-flex items-center gap-1 pl-3 pr-1 py-1 rounded-xl border border-dashed border-neutral-300 bg-white focus-within:border-[#D8232A]">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void submit(); } }}
        placeholder="Add subcategory…"
        className="w-36 text-xs font-semibold outline-none bg-transparent placeholder:text-neutral-400"
        disabled={busy}
      />
      <button
        type="button"
        onClick={() => void submit()}
        disabled={!name.trim() || busy}
        title="Add (Enter)"
        className="p-1 rounded-lg text-[#D8232A] hover:bg-red-50 disabled:text-neutral-300 disabled:hover:bg-transparent cursor-pointer"
      >
        {busy ? <Spinner small /> : <Plus className="w-3.5 h-3.5" />}
      </button>
    </div>
  );
}

/* ── Page ────────────────────────────────────────────────────────────────── */

export function CategoriesPage() {
  const can = useCan();
  const canCreate = can(PERM.CATEGORIES_CREATE);
  const canEdit = can(PERM.CATEGORIES_EDIT);
  const canDelete = can(PERM.CATEGORIES_DELETE);

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  // Division modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState<CategoryForm>(emptyCategoryForm);
  const [showMore, setShowMore] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Subcategory modal (rename / Bangla name)
  const [editingSub, setEditingSub] = useState<Subcategory | null>(null);
  const [subName, setSubName] = useState('');
  const [subNameBn, setSubNameBn] = useState('');
  const [savingSub, setSavingSub] = useState(false);
  const [subError, setSubError] = useState<string | null>(null);

  const load = useCallback(() => {
    return api
      .get<{ categories: Category[] }>('/admin/categories')
      .then((res) => setCategories(res.categories))
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Auto-hide the green notice after a few seconds.
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(t);
  }, [notice]);

  const sorted = useMemo(() => [...categories].sort(bySort), [categories]);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.nameBn ?? '').toLowerCase().includes(q) ||
        c.slug.includes(q) ||
        c.subcategories.some((s) => s.name.toLowerCase().includes(q) || (s.nameBn ?? '').toLowerCase().includes(q))
    );
  }, [sorted, query]);

  const totalSubs = categories.reduce((n, c) => n + c.subcategories.length, 0);
  const hiddenCount = categories.filter((c) => !c.isActive).length;

  const set = <K extends keyof CategoryForm>(key: K, value: CategoryForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  /** Replace one category in state with a fresh copy from the API. */
  const patchLocal = (next: Category) =>
    setCategories((prev) => prev.map((c) => (c.id === next.id ? { ...next, subcategories: next.subcategories ?? c.subcategories } : c)));

  /* ── Division actions ── */

  const openCreate = () => {
    setEditing(null);
    setForm(emptyCategoryForm);
    setShowMore(false);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (c: Category) => {
    setEditing(c);
    setForm(fromCategory(c));
    setShowMore(false);
    setFormError(null);
    setModalOpen(true);
  };

  const submitCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const payload = categoryPayload(form);
      if (editing) {
        if (payload.slug === editing.slug) delete payload.slug;
        const res = await api.patch<{ category: Category }>(`/admin/categories/${editing.id}`, payload);
        patchLocal(res.category);
        setNotice(`Saved “${res.category.name}”.`);
      } else {
        const res = await api.post<{ category: Category }>('/admin/categories', payload);
        setCategories((prev) => [...prev, { ...res.category, subcategories: res.category.subcategories ?? [] }]);
        setNotice(`Added “${res.category.name}”. Add its subcategories below.`);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(errMsg(err, 'Save failed'));
    } finally {
      setSaving(false);
    }
  };

  const removeCategory = async (c: Category) => {
    if (!window.confirm(`Delete division "${c.name}"? Its ${c.subcategories.length} subcategories are deleted too.`)) return;
    setError(null);
    try {
      await api.del(`/admin/categories/${c.id}`);
      setCategories((prev) => prev.filter((x) => x.id !== c.id));
      setNotice(`Deleted “${c.name}”.`);
    } catch (err) {
      setError(errMsg(err, 'Delete failed'));
    }
  };

  const toggleActive = async (c: Category) => {
    setError(null);
    try {
      const res = await api.patch<{ category: Category }>(`/admin/categories/${c.id}`, { isActive: !c.isActive });
      patchLocal(res.category);
    } catch (err) {
      setError(errMsg(err, 'Could not change visibility'));
    }
  };

  /** Move one division and renumber the whole list 1..n (safe even when old orders tie). */
  const move = async (c: Category, dir: -1 | 1) => {
    const ids = sorted.map((x) => x.id);
    const idx = ids.indexOf(c.id);
    const to = idx + dir;
    if (to < 0 || to >= ids.length) return;
    [ids[idx], ids[to]] = [ids[to], ids[idx]];
    setError(null);
    // Optimistic: reorder locally first so the list doesn't jump.
    setCategories((prev) => prev.map((x) => ({ ...x, sortOrder: ids.indexOf(x.id) + 1 })));
    try {
      await api.put('/admin/categories/reorder', { ids });
    } catch (err) {
      setError(errMsg(err, 'Reorder failed'));
      void load();
    }
  };

  /* ── Subcategory actions ── */

  const addSub = async (cat: Category, name: string): Promise<boolean> => {
    setError(null);
    try {
      const res = await api.post<{ subcategory: Subcategory }>('/admin/subcategories', { categoryId: cat.id, name });
      setCategories((prev) =>
        prev.map((c) => (c.id === cat.id ? { ...c, subcategories: [...c.subcategories, res.subcategory] } : c))
      );
      return true;
    } catch (err) {
      setError(errMsg(err, 'Could not add subcategory'));
      return false;
    }
  };

  const updateSubLocal = (sub: Subcategory) =>
    setCategories((prev) =>
      prev.map((c) => ({ ...c, subcategories: c.subcategories.map((s) => (s.id === sub.id ? sub : s)) }))
    );

  const toggleSub = async (sub: Subcategory) => {
    setError(null);
    try {
      const res = await api.patch<{ subcategory: Subcategory }>(`/admin/subcategories/${sub.id}`, { isActive: !sub.isActive });
      updateSubLocal(res.subcategory);
    } catch (err) {
      setError(errMsg(err, 'Could not change visibility'));
    }
  };

  const openSubEdit = (sub: Subcategory) => {
    setEditingSub(sub);
    setSubName(sub.name);
    setSubNameBn(sub.nameBn ?? '');
    setSubError(null);
  };

  const submitSub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSub) return;
    setSavingSub(true);
    setSubError(null);
    try {
      const res = await api.patch<{ subcategory: Subcategory; productsUpdated?: number }>(
        `/admin/subcategories/${editingSub.id}`,
        { name: subName.trim(), nameBn: subNameBn.trim() || null }
      );
      updateSubLocal(res.subcategory);
      setEditingSub(null);
      setNotice(
        res.productsUpdated
          ? `Renamed — ${res.productsUpdated} product(s) moved along with it.`
          : `Saved “${res.subcategory.name}”.`
      );
    } catch (err) {
      setSubError(errMsg(err, 'Save failed'));
    } finally {
      setSavingSub(false);
    }
  };

  const removeSub = async (cat: Category, sub: Subcategory) => {
    if (!window.confirm(`Delete subcategory "${sub.name}" from ${cat.name}?`)) return;
    setError(null);
    try {
      await api.del(`/admin/subcategories/${sub.id}`);
      setCategories((prev) =>
        prev.map((c) => (c.id === cat.id ? { ...c, subcategories: c.subcategories.filter((s) => s.id !== sub.id) } : c))
      );
    } catch (err) {
      setError(errMsg(err, 'Delete failed'));
    }
  };

  const moveSub = async (cat: Category, sub: Subcategory, dir: -1 | 1) => {
    const ids = [...cat.subcategories].sort(bySort).map((s) => s.id);
    const idx = ids.indexOf(sub.id);
    const to = idx + dir;
    if (to < 0 || to >= ids.length) return;
    [ids[idx], ids[to]] = [ids[to], ids[idx]];
    setError(null);
    setCategories((prev) =>
      prev.map((c) =>
        c.id === cat.id ? { ...c, subcategories: c.subcategories.map((s) => ({ ...s, sortOrder: ids.indexOf(s.id) + 1 })) } : c
      )
    );
    try {
      await api.put('/admin/subcategories/reorder', { ids });
    } catch (err) {
      setError(errMsg(err, 'Reorder failed'));
      void load();
    }
  };

  /* ── Render ── */

  const slugPreview = form.slug.trim() ? slugify(form.slug) : slugify(form.name) || '…';

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Catalog"
        title="Categories"
        desc="Divisions and their subcategories drive the storefront menu, home-page category cards, footer and shop filters. Add a name and a picture — that's all a division needs."
        icon={<LayoutGrid className="w-5 h-5" />}
        actions={
          canCreate ? (
            <Button onClick={openCreate} className="gap-1">
              <Plus className="w-3.5 h-3.5" /> New division
            </Button>
          ) : undefined
        }
      />

      {/* Summary + search */}
      {!loading && categories.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search divisions or subcategories…"
              className="w-full pl-9 pr-8 py-2 rounded-xl border border-neutral-200 bg-white text-sm outline-none focus:border-[#D8232A]"
            />
            {query && (
              <button onClick={() => setQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <p className="text-xs text-neutral-500">
            <strong className="text-neutral-800">{categories.length}</strong> divisions ·{' '}
            <strong className="text-neutral-800">{totalSubs}</strong> subcategories
            {hiddenCount > 0 && <> · {hiddenCount} hidden</>}
          </p>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          <span className="flex-1">{error}</span>
          <button onClick={() => setError(null)} className="cursor-pointer"><X className="w-3.5 h-3.5" /></button>
        </div>
      )}
      {notice && (
        <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
          <Check className="w-3.5 h-3.5" /> {notice}
        </p>
      )}

      {loading ? (
        <Spinner />
      ) : categories.length === 0 ? (
        <div className="bg-white rounded-2xl border border-neutral-200 p-6 text-center space-y-3">
          <EmptyState icon={<LayoutGrid className="w-6 h-6" />} title="No divisions yet" hint="A division is a top-level section of your store, like “Food” or “Beauty”." />
          {canCreate && (
            <Button onClick={openCreate} className="gap-1 mx-auto">
              <Plus className="w-3.5 h-3.5" /> Add your first division
            </Button>
          )}
        </div>
      ) : visible.length === 0 ? (
        <div className="bg-white rounded-2xl border border-neutral-200">
          <EmptyState icon={<Search className="w-6 h-6" />} title="Nothing matches" hint={`No division or subcategory contains “${query}”.`} />
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((c) => {
            const pos = sorted.findIndex((x) => x.id === c.id);
            const subs = [...c.subcategories].sort(bySort);
            const picture = c.gridImage || c.image;
            return (
              <div key={c.id} className={`bg-white rounded-2xl border ${c.isActive ? 'border-neutral-200' : 'border-dashed border-neutral-300'}`}>
                <div className="flex items-center gap-4 p-4 border-b border-neutral-100">
                  {picture ? (
                    <img src={adminImageUrl(picture)} alt="" className={`w-14 h-14 rounded-xl object-cover bg-neutral-100 shrink-0 ${c.isActive ? '' : 'opacity-50'}`} />
                  ) : (
                    <button
                      type="button"
                      onClick={() => canEdit && openEdit(c)}
                      title={canEdit ? 'Add a picture' : undefined}
                      className="w-14 h-14 rounded-xl flex items-center justify-center text-white font-black text-sm shrink-0 cursor-pointer"
                      style={{ backgroundColor: c.accentColor }}
                    >
                      {c.name.substring(0, 3)}
                    </button>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-black text-neutral-900">{c.name}</h3>
                      {c.nameBn && <span className="text-sm text-neutral-400">{c.nameBn}</span>}
                      {c.badge && <Badge color="bg-neutral-100 text-neutral-600">{c.badge}</Badge>}
                      {!c.isActive && <Badge color="bg-amber-100 text-amber-700">Hidden from store</Badge>}
                      {!picture && <Badge color="bg-red-50 text-red-600">No picture</Badge>}
                    </div>
                    {c.tagline && <p className="text-xs font-semibold text-neutral-500 mt-0.5 truncate">{c.tagline}</p>}
                    <p className="text-[10px] text-neutral-400 mt-0.5">/{c.slug}</p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {canEdit && !query && (
                      <>
                        <button onClick={() => void move(c, -1)} disabled={pos === 0} title="Move up"
                          className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer">
                          <ChevronUp className="w-4 h-4" />
                        </button>
                        <button onClick={() => void move(c, 1)} disabled={pos === sorted.length - 1} title="Move down"
                          className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer">
                          <ChevronDown className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    {canEdit && (
                      <button onClick={() => void toggleActive(c)} title={c.isActive ? 'Hide from storefront' : 'Show on storefront'}
                        className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 cursor-pointer">
                        {c.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4 text-amber-600" />}
                      </button>
                    )}
                    {canEdit && (
                      <button onClick={() => openEdit(c)} title="Edit division"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-neutral-600 hover:bg-neutral-100 cursor-pointer">
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </button>
                    )}
                    {canDelete && (
                      <button onClick={() => void removeCategory(c)} title="Delete division"
                        className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Subcategories */}
                <div className="px-4 py-3">
                  <div className="text-[10px] font-black uppercase tracking-widest text-neutral-500 flex items-center gap-1.5 mb-2">
                    <Layers className="w-3.5 h-3.5 text-neutral-400" /> Subcategories ({subs.length})
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {subs.map((sub, i) => (
                      <div key={sub.id}
                        className={`group inline-flex items-center gap-1 pl-3 pr-1 py-1 rounded-xl border ${sub.isActive ? 'border-neutral-200 bg-neutral-50' : 'border-dashed border-neutral-300 bg-white'}`}>
                        <span className={`text-xs font-bold ${sub.isActive ? 'text-neutral-800' : 'text-neutral-400 line-through'}`}>
                          {sub.name}
                          {sub.nameBn && <span className="text-neutral-400 font-normal"> · {sub.nameBn}</span>}
                        </span>
                        {canEdit && (
                          <>
                            {!query && (
                              <>
                                <button onClick={() => void moveSub(c, sub, -1)} disabled={i === 0} title="Move left"
                                  className="p-0.5 rounded text-neutral-300 hover:text-neutral-800 disabled:opacity-30 cursor-pointer">
                                  <ChevronUp className="w-3.5 h-3.5 -rotate-90" />
                                </button>
                                <button onClick={() => void moveSub(c, sub, 1)} disabled={i === subs.length - 1} title="Move right"
                                  className="p-0.5 rounded text-neutral-300 hover:text-neutral-800 disabled:opacity-30 cursor-pointer">
                                  <ChevronDown className="w-3.5 h-3.5 -rotate-90" />
                                </button>
                              </>
                            )}
                            <button onClick={() => void toggleSub(sub)} title={sub.isActive ? 'Hide' : 'Show'}
                              className="p-0.5 rounded text-neutral-300 hover:text-neutral-800 cursor-pointer">
                              {sub.isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 text-amber-600" />}
                            </button>
                            <button onClick={() => openSubEdit(sub)} title="Rename"
                              className="p-0.5 rounded text-neutral-300 hover:text-neutral-800 cursor-pointer">
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        {canDelete && (
                          <button onClick={() => void removeSub(c, sub)} title="Delete"
                            className="p-0.5 rounded text-neutral-300 hover:text-red-600 cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                    {canCreate && <QuickAddSub onAdd={(name) => addSub(c, name)} />}
                    {subs.length === 0 && !canCreate && (
                      <p className="text-[11px] text-neutral-400">No subcategories.</p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Division create / edit */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit division — ${editing.name}` : 'New division'}>
        <form onSubmit={submitCategory} className="space-y-4">
          {formError && <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{formError}</p>}

          <div className="grid grid-cols-2 gap-3">
            <Field label="Name">
              <TextInput required autoFocus value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Beauty" />
            </Field>
            <Field label="Name (বাংলা)">
              <TextInput value={form.nameBn} onChange={(e) => set('nameBn', e.target.value)} placeholder="optional" />
            </Field>
          </div>

          <ImageSlot
            label="Picture"
            hint="Used for the home-page category card and anywhere the division needs an image."
            value={form.image}
            onChange={(url) => set('image', url)}
          />

          <Toggle checked={form.isActive} onChange={(v) => set('isActive', v)} label="Show on storefront" />

          <button type="button" onClick={() => setShowMore((v) => !v)}
            className="flex items-center gap-1 text-xs font-bold text-neutral-500 hover:text-neutral-900 cursor-pointer">
            <ChevronRight className={`w-3.5 h-3.5 transition-transform ${showMore ? 'rotate-90' : ''}`} />
            {showMore ? 'Fewer options' : 'More options (text, colours, extra pictures, link)'}
          </button>

          {showMore && (
            <div className="space-y-4 rounded-xl border border-neutral-200 bg-neutral-50/60 p-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Tagline"><TextInput value={form.tagline} onChange={(e) => set('tagline', e.target.value)} placeholder="Short line under the name" /></Field>
                <Field label="Tagline (বাংলা)"><TextInput value={form.taglineBn} onChange={(e) => set('taglineBn', e.target.value)} /></Field>
              </div>
              <Field label="Description"><TextArea rows={2} value={form.description} onChange={(e) => set('description', e.target.value)} /></Field>
              <Field label="Description (বাংলা)"><TextArea rows={2} value={form.descriptionBn} onChange={(e) => set('descriptionBn', e.target.value)} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Badge" hint="Small chip, e.g. “Food & Staples”"><TextInput value={form.badge} onChange={(e) => set('badge', e.target.value)} /></Field>
                <Field label="Accent colour">
                  <div className="flex items-center gap-2">
                    <input type="color" value={/^#[0-9a-f]{6}$/i.test(form.accentColor) ? form.accentColor : '#D8232A'}
                      onChange={(e) => set('accentColor', e.target.value)}
                      className="w-10 h-9 rounded-lg border border-neutral-200 cursor-pointer bg-white p-0.5" />
                    <TextInput value={form.accentColor} onChange={(e) => set('accentColor', e.target.value)} placeholder="#D8232A" />
                  </div>
                </Field>
              </div>
              <ImageSlot label="Category card picture (optional)" hint="Only if the home-page card should use a different picture."
                value={form.gridImage} fallback={form.image} onChange={(url) => set('gridImage', url)} />
              <ImageSlot label="Hero slider picture (optional)" value={form.heroImage} onChange={(url) => set('heroImage', url)} />
              <div className="grid grid-cols-2 gap-3">
                <Field label="Web address (slug)" hint={editing ? 'Locked while products use it' : 'Leave blank to create it from the name'}>
                  <TextInput value={form.slug} onChange={(e) => set('slug', e.target.value)} placeholder={slugify(form.name) || 'auto'} />
                </Field>
                <Field label="Brand filter value" hint="Defaults to the name">
                  <TextInput value={form.brand} onChange={(e) => set('brand', e.target.value)} placeholder={form.name} />
                </Field>
              </div>
              <p className="text-[11px] text-neutral-400">Shop link: <code>/{slugPreview}</code></p>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" type="button" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving || !form.name.trim()}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Create division'}</Button>
          </div>
        </form>
      </Modal>

      {/* Subcategory rename */}
      <Modal open={!!editingSub} onClose={() => setEditingSub(null)} title={editingSub ? `Rename — ${editingSub.name}` : ''}>
        <form onSubmit={submitSub} className="space-y-4">
          {subError && <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{subError}</p>}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Name"><TextInput required autoFocus value={subName} onChange={(e) => setSubName(e.target.value)} /></Field>
            <Field label="Name (বাংলা)"><TextInput value={subNameBn} onChange={(e) => setSubNameBn(e.target.value)} placeholder="optional" /></Field>
          </div>
          <p className="text-[11px] text-neutral-400">Products in this subcategory move with the new name automatically.</p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" type="button" onClick={() => setEditingSub(null)}>Cancel</Button>
            <Button type="submit" disabled={savingSub || !subName.trim()}>{savingSub ? 'Saving…' : 'Save'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
