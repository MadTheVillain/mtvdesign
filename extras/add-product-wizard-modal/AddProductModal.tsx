// Adapted from Cue (cuedesign.space), MIT, (c) 2026 Cue
/**
 * Add Product Modal: 4-step wizard with draft, image upload and publish.
 *
 *   <AddProductModal open={open} onClose={() => setOpen(false)} onPublish={p => save(p)} />
 */
import React, { useEffect, useRef, useState } from 'react';

export interface ProductPayload {
  name: string;
  description: string;
  category: string;
  price: string;
  compare: string;
  currency: string;
  pics: { name: string; data: string }[];
  publish: boolean;
  guest: boolean;
  inventory: boolean;
  email: boolean;
}

export interface AddProductModalProps {
  open: boolean;
  onClose: () => void;
  onPublish?: (payload: ProductPayload) => void | Promise<void>;
  storageKey?: string;
  /** Render in the page flow instead of a full-screen overlay. */
  inline?: boolean;
  title?: string;
  subtitle?: string;
  categories?: string[];
  /** Initial values, for example to prefill the form. */
  initial?: Partial<ProductPayload>;
}

const EMPTY: ProductPayload = {
  name: '', description: '', category: '',
  price: '', compare: '', currency: 'USD',
  pics: [],
  publish: true, guest: true, inventory: false, email: false,
};

const STEPS = ['General', 'Pricing', 'Files', 'Settings'] as const;
const DEFAULT_CATEGORIES = ['Component kit', 'Template', 'Icons', 'Illustrations', 'Font', 'Other'];

export default function AddProductModal({
  open, onClose, onPublish,
  storageKey = 'ql.addProduct.draft',
  inline = false,
  title = 'Add product',
  subtitle = 'Add a new product to your store.',
  categories = DEFAULT_CATEGORIES,
  initial,
}: AddProductModalProps) {
  const [step, setStep] = useState(1);
  const [data, setData] = useState<ProductPayload>({ ...EMPTY, ...initial });
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<{ msg: string; error?: boolean } | null>(null);
  const [phase, setPhase] = useState<'edit' | 'publishing' | 'done'>('edit');
  const [dragOver, setDragOver] = useState(false);
  const [askDiscard, setAskDiscard] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const publishTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alive = useRef(true);
  const dialogRef = useRef<HTMLDivElement>(null);

  function showToast(msg: string, error = false) {
    setToast({ msg, error });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 1800);
  }

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (toastTimer.current) clearTimeout(toastTimer.current);
      if (publishTimer.current) clearTimeout(publishTimer.current);
    };
  }, []);

  // Restore a saved draft when the modal opens.
  useEffect(() => {
    if (!open) return;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        setData({ ...EMPTY, ...JSON.parse(raw) });
        showToast('Draft restored');
      }
    } catch { /* storage not available */ }
  }, [open, storageKey]);

  // Escape asks to close, focus moves into the dialog.
  useEffect(() => {
    if (!open) return;
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') requestClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!open) return null;

  function validate(currentStep: number): boolean {
    if (currentStep === 1 && !data.name.trim()) {
      setErrors({ name: true }); showToast('Name is required', true); return false;
    }
    if (currentStep === 2 && (!data.price || Number(data.price) <= 0)) {
      setErrors({ price: true }); showToast('Enter a valid price', true); return false;
    }
    return true;
  }

  function goTo(target: number) {
    if (target <= step) { setStep(target); return; }
    if (validate(step)) setStep(step + 1);
  }

  function next() {
    if (!validate(step)) return;
    if (step < STEPS.length) setStep(step + 1);
    else publish();
  }

  function saveDraft() {
    try { localStorage.setItem(storageKey, JSON.stringify({ ...data, pics: [] })); } catch { /* ignore */ }
    showToast('Draft saved');
  }

  function publish() {
    setPhase('publishing');
    publishTimer.current = setTimeout(async () => {
      try { localStorage.removeItem(storageKey); } catch { /* ignore */ }
      try { await onPublish?.(data); } finally {
        if (alive.current) setPhase('done');
      }
    }, 900);
  }

  function reset() {
    setData({ ...EMPTY, ...initial }); setStep(1); setPhase('edit'); setErrors({}); setAskDiscard(false);
  }

  function closeNow() {
    try { localStorage.removeItem(storageKey); } catch { /* ignore */ }
    reset();
    onClose();
  }

  function requestClose() {
    const dirty = data.name || data.description || data.price;
    if (phase === 'done' || !dirty) closeNow();
    else setAskDiscard(true);
  }

  function updateField<K extends keyof ProductPayload>(key: K, value: ProductPayload[K]) {
    setData(d => ({ ...d, [key]: value }));
    if (errors[key as string]) setErrors(e => ({ ...e, [key]: false }));
  }

  function addFiles(files: FileList | null) {
    if (!files) return;
    [...files].forEach(f => {
      if (!f.type.startsWith('image/')) return;
      if (data.pics.length >= 10) { showToast('Max 10 images', true); return; }
      const reader = new FileReader();
      reader.onload = () => {
        setData(d => d.pics.length >= 10 ? d : ({ ...d, pics: [...d.pics, { name: f.name, data: reader.result as string }] }));
      };
      reader.readAsDataURL(f);
    });
  }

  const isLast = step === STEPS.length;
  const primaryLabel = phase === 'publishing' ? 'Publishing...' : (isLast ? 'Publish product' : 'Next step');

  return (
    <>
      <style>{CSS}</style>
      <div className={`apm-scrim${inline ? ' apm-inline' : ''}`}>
        <div className="apm-modal" role="dialog" aria-modal={inline ? undefined : true} aria-labelledby="apm-title" tabIndex={-1} ref={dialogRef}>
          <div className="apm-inner">

            <div className="apm-header">
              <div className="apm-brand-mark" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <path d="M16 10a4 4 0 0 1-8 0" />
                </svg>
              </div>
              <div className="apm-header-text">
                <div className="apm-title" id="apm-title">{title}</div>
                <div className="apm-subtitle">{subtitle}</div>
              </div>
              <button className="apm-close" type="button" onClick={requestClose} aria-label="Close">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>

            {phase !== 'done' && (
              <div className="apm-stepper" role="group" aria-label="Steps">
                {STEPS.map((label, i) => {
                  const n = i + 1;
                  const state = n === step ? 'active' : n < step ? 'done' : '';
                  return (
                    <button key={label} type="button" className={`apm-step ${state}`} onClick={() => goTo(n)} aria-current={n === step ? 'step' : undefined}>
                      <span className="apm-step-num">{n < step ? '' : n}</span>
                      <span className="apm-step-label">{label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="apm-panels">
              {phase === 'done' ? (
                <div className="apm-panel">
                  <div className="apm-success">
                    <div className="apm-success-icon">
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                    </div>
                    <div className="apm-success-title">Product added</div>
                    <div className="apm-success-desc">Your product is live on the store.</div>
                    <dl className="apm-summary">
                      <dt>Name</dt><dd>{data.name}</dd>
                      <dt>Price</dt>
                      <dd>{data.currency} {Number(data.price).toFixed(2)}
                        {data.compare && <span className="apm-compare"> {data.currency} {Number(data.compare).toFixed(2)}</span>}
                      </dd>
                      <dt>Images</dt><dd>{data.pics.length} attached</dd>
                      <dt>Published</dt><dd>{data.publish ? 'Yes, live now' : 'Draft only'}</dd>
                    </dl>
                  </div>
                </div>
              ) : step === 1 ? (
                <div className="apm-panel" key="s1">
                  <div className="apm-form-panel">
                    <FormGroup label="Name" htmlFor="apm-name" required>
                      <input id="apm-name" className={`apm-input ${errors.name ? 'error' : ''}`} value={data.name}
                        onChange={e => updateField('name', e.target.value)} placeholder="e.g. Starter dashboard kit" aria-invalid={!!errors.name} />
                      <div className="apm-help">Give your product a short and clear name.</div>
                    </FormGroup>
                    <FormGroup label="Description" htmlFor="apm-desc">
                      <textarea id="apm-desc" className="apm-textarea" value={data.description}
                        onChange={e => updateField('description', e.target.value)}
                        placeholder="A tidy set of components for building dashboards and landing pages." />
                      <div className="apm-help">Give your product a short and clear description.</div>
                    </FormGroup>
                    <FormGroup label="Category" htmlFor="apm-cat">
                      <select id="apm-cat" className="apm-input" value={data.category} onChange={e => updateField('category', e.target.value)}>
                        <option value="">Select a category...</option>
                        {categories.map(o => <option key={o}>{o}</option>)}
                      </select>
                    </FormGroup>
                  </div>
                  <div className="apm-bottom-help">Set the basics that appear on the product page and search results.</div>
                </div>
              ) : step === 2 ? (
                <div className="apm-panel" key="s2">
                  <div className="apm-form-panel">
                    <div className="apm-row-2">
                      <FormGroup label="Price" htmlFor="apm-price" required>
                        <div className="apm-price-wrap">
                          <span className="apm-prefix">$</span>
                          <input id="apm-price" className={`apm-input ${errors.price ? 'error' : ''}`} type="number" step="0.01" min="0"
                            value={data.price} onChange={e => updateField('price', e.target.value)} placeholder="49.00" aria-invalid={!!errors.price} />
                        </div>
                        <div className="apm-help">Base list price.</div>
                      </FormGroup>
                      <FormGroup label="Compare-at" htmlFor="apm-compare">
                        <div className="apm-price-wrap">
                          <span className="apm-prefix">$</span>
                          <input id="apm-compare" className="apm-input" type="number" step="0.01" min="0"
                            value={data.compare} onChange={e => updateField('compare', e.target.value)} placeholder="79.00" />
                        </div>
                        <div className="apm-help">Shows as strikethrough.</div>
                      </FormGroup>
                    </div>
                    <FormGroup label="Currency" htmlFor="apm-cur">
                      <select id="apm-cur" className="apm-input" value={data.currency} onChange={e => updateField('currency', e.target.value)}>
                        {['USD', 'EUR', 'GBP', 'INR', 'JPY'].map(c => <option key={c}>{c}</option>)}
                      </select>
                    </FormGroup>
                  </div>
                  <div className="apm-bottom-help">Buyers see the base price. Compare-at renders next to it as strikethrough.</div>
                </div>
              ) : step === 3 ? (
                <div className="apm-panel" key="s3">
                  <div className="apm-form-panel">
                    <FormGroup label="Product images">
                      <label
                        className={`apm-dropzone ${dragOver ? 'drag' : ''}`}
                        onDragEnter={e => { e.preventDefault(); setDragOver(true); }}
                        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                        onDragLeave={() => setDragOver(false)}
                        onDrop={e => { e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files); }}
                      >
                        <div className="apm-dd-icon" aria-hidden="true">
                          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="3" y="3" width="18" height="15" rx="2" />
                            <circle cx="8" cy="8" r="1.5" />
                            <polyline points="21 12 16 7 7 16" />
                            <line x1="12" y1="18" x2="12" y2="23" />
                            <polyline points="9 21 12 18 15 21" />
                          </svg>
                        </div>
                        <div className="apm-dd-text">Drop your images here, or</div>
                        <span className="apm-dd-btn">Click to browse</span>
                        <input className="apm-file" type="file" accept="image/*" multiple onChange={e => addFiles(e.target.files)} />
                      </label>
                      {data.pics.length > 0 && (
                        <div className="apm-preview-grid">
                          {data.pics.map((img, i) => (
                            <div key={i} className="apm-preview" style={{ backgroundImage: `url("${img.data}")` }}>
                              <button className="apm-preview-remove" type="button" aria-label={`Remove ${img.name}`}
                                onClick={() => setData(d => ({ ...d, pics: d.pics.filter((_, j) => j !== i) }))}>x</button>
                            </div>
                          ))}
                        </div>
                      )}
                    </FormGroup>
                  </div>
                  <div className="apm-bottom-help">Add up to 10 pictures. Used in checkout, email and social sharing. {data.pics.length}/10 selected.</div>
                </div>
              ) : (
                <div className="apm-panel" key="s4">
                  <div className="apm-form-panel">
                    {([
                      ['publish', 'Publish immediately', 'Product is visible in the storefront on save.'],
                      ['guest', 'Allow guest checkout', 'Buyers can purchase without an account.'],
                      ['inventory', 'Track inventory', 'Deduct stock automatically on purchase.'],
                      ['email', 'Send launch email', 'Notify subscribers when this product goes live.'],
                    ] as const).map(([key, name, desc]) => (
                      <div key={key} className="apm-toggle-row">
                        <div>
                          <div className="apm-toggle-name">{name}</div>
                          <div className="apm-toggle-desc">{desc}</div>
                        </div>
                        <button type="button" className={`apm-toggle ${data[key] ? 'on' : ''}`} role="switch" aria-checked={data[key]}
                          aria-label={name} onClick={() => updateField(key, !data[key] as never)} />
                      </div>
                    ))}
                  </div>
                  <div className="apm-bottom-help">These settings can be changed later from the product settings tab.</div>
                </div>
              )}
            </div>

            {askDiscard ? (
              <div className="apm-footer apm-discard" role="alertdialog" aria-label="Discard product">
                <span className="apm-discard-text">Discard this product?</span>
                <button className="apm-btn apm-btn-draft" type="button" onClick={() => setAskDiscard(false)}>Keep editing</button>
                <button className="apm-btn apm-btn-danger" type="button" onClick={closeNow}>Discard</button>
              </div>
            ) : (
              <div className="apm-footer">
                {phase === 'done' ? (
                  <>
                    <button className="apm-btn apm-btn-draft" type="button" onClick={reset}>Add another</button>
                    <button className="apm-btn apm-btn-primary" type="button" onClick={closeNow}>View product</button>
                  </>
                ) : (
                  <>
                    {step > 1 && <button className="apm-btn apm-btn-back" type="button" onClick={() => setStep(step - 1)}>Back</button>}
                    <button className="apm-btn apm-btn-draft" type="button" onClick={saveDraft} disabled={phase === 'publishing'}>Save as draft</button>
                    <button className="apm-btn apm-btn-primary" type="button" onClick={next} disabled={phase === 'publishing'}>{primaryLabel}</button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {toast && (
          <div className="apm-toast" role="status">
            <span className="apm-tick" style={{ color: toast.error ? 'var(--apm-down)' : 'var(--apm-up)' }}>{toast.error ? '!' : '\u2713'}</span>
            <span>{toast.msg}</span>
          </div>
        )}
      </div>
    </>
  );
}

function FormGroup({ label, htmlFor, required, children }: { label: string; htmlFor?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div className="apm-form-group">
      <label className="apm-label" htmlFor={htmlFor}>{label}{required && <span className="apm-req"> *</span>}</label>
      {children}
    </div>
  );
}

const CSS = `
.apm-scrim {
  --apm-bg: var(--ql-bg, #f3f2ee);
  --apm-surface: var(--ql-surface-1, #faf9f6);
  --apm-surface-2: var(--ql-surface-2, #eeede8);
  --apm-surface-3: var(--ql-surface-3, #e5e3dc);
  --apm-text: var(--ql-text, #111110);
  --apm-text-2: var(--ql-text-2, #4a4944);
  --apm-muted: var(--ql-text-3, #6d6b64);
  --apm-line: var(--ql-hairline, rgba(17,17,16,.1));
  --apm-line-strong: var(--ql-hairline-strong, rgba(17,17,16,.22));
  --apm-accent: var(--ql-accent, #111110);
  --apm-on-accent: var(--ql-on-accent, #faf9f6);
  --apm-focus: var(--ql-focus, #2a4bd7);
  --apm-up: var(--ql-up, #0b6e4d);
  --apm-down: var(--ql-down, #b3261e);
  --apm-lift: var(--ql-lift, 0 0 0 1px rgba(17,17,16,.1), 0 24px 50px -16px rgba(17,17,16,.28));
  position: fixed; inset: 0;
  background: color-mix(in srgb, var(--apm-text) 28%, transparent);
  display: flex; align-items: center; justify-content: center;
  padding: 20px; z-index: 1000; box-sizing: border-box;
  font-family: var(--ql-font, Inter, -apple-system, "Segoe UI", sans-serif);
  color: var(--apm-text);
}
.apm-scrim.apm-inline { position: relative; inset: auto; background: transparent; z-index: auto; min-height: 100%; width: 100%; }
.apm-scrim *, .apm-scrim *::before, .apm-scrim *::after { box-sizing: border-box; }
.apm-modal {
  background: var(--apm-surface); border-radius: var(--ql-r-4, 24px);
  width: 100%; max-width: 520px; max-height: calc(100vh - 40px);
  position: relative; overflow: hidden; outline: none;
  display: flex; flex-direction: column;
  box-shadow: var(--apm-lift);
}
.apm-inline .apm-modal { max-height: none; }
.apm-modal::before {
  content: ''; position: absolute; inset: 0 0 auto 0; height: 140px;
  background-image:
    linear-gradient(to right, var(--apm-line) 1px, transparent 1px),
    linear-gradient(to bottom, var(--apm-line) 1px, transparent 1px);
  background-size: 20px 20px;
  -webkit-mask-image: linear-gradient(to bottom, #000 0%, transparent 100%);
          mask-image: linear-gradient(to bottom, #000 0%, transparent 100%);
  pointer-events: none;
}
.apm-inner { position: relative; padding: 24px 26px 24px; display: flex; flex-direction: column; min-height: 0; flex: 1; }
.apm-header { display: flex; gap: 12px; margin-bottom: 16px; flex-shrink: 0; }
.apm-brand-mark {
  width: 44px; height: 44px; border-radius: var(--ql-r-2, 12px);
  background: var(--apm-accent); color: var(--apm-on-accent);
  display: flex; align-items: center; justify-content: center; flex-shrink: 0;
  box-shadow: 0 6px 14px -4px color-mix(in srgb, var(--apm-text) 45%, transparent), 0 1px 2px color-mix(in srgb, var(--apm-text) 25%, transparent);
}
.apm-header-text { flex: 1; padding-top: 2px; }
.apm-title { font-family: var(--ql-font-display, var(--ql-font, Inter, sans-serif)); font-size: var(--ql-t-20, 1.25rem); font-weight: 600; letter-spacing: -0.02em; }
.apm-subtitle { font-size: var(--ql-t-13, .8125rem); color: var(--apm-muted); margin-top: 2px; }
.apm-close {
  background: transparent; border: none;
  width: 44px; height: 44px; margin: -6px -8px 0 0; border-radius: var(--ql-r-pill, 999px);
  display: flex; align-items: center; justify-content: center;
  color: var(--apm-muted); cursor: pointer; align-self: flex-start;
  transition: background var(--ql-m-fast, 160ms);
}
.apm-close:hover { background: var(--apm-surface-2); color: var(--apm-text); }
.apm-stepper {
  background: var(--apm-surface-2); border-radius: var(--ql-r-pill, 999px);
  padding: 4px; display: flex; gap: 4px; margin-bottom: 16px; flex-shrink: 0;
}
.apm-step {
  flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px;
  min-height: 44px; padding: 0 6px; border-radius: var(--ql-r-pill, 999px);
  font-family: inherit; font-size: var(--ql-t-12, .75rem); font-weight: 500; color: var(--apm-text-2);
  background: transparent; border: none; cursor: pointer; user-select: none;
  transition: background var(--ql-m-fast, 160ms), color var(--ql-m-fast, 160ms), box-shadow var(--ql-m-fast, 160ms);
}
.apm-step:hover { color: var(--apm-text); }
.apm-step.active { background: var(--apm-surface); color: var(--apm-text); box-shadow: var(--ql-ring, 0 0 0 1px rgba(17,17,16,.09), 0 1px 2px rgba(17,17,16,.05)); }
.apm-step-num {
  width: 20px; height: 20px; border-radius: 50%;
  background: var(--apm-surface-3); color: var(--apm-text-2);
  display: flex; align-items: center; justify-content: center;
  font-size: var(--ql-t-11, .6875rem); font-weight: 700; font-variant-numeric: tabular-nums;
  transition: background var(--ql-m-fast, 160ms);
}
.apm-step.active .apm-step-num { background: var(--apm-accent); color: var(--apm-on-accent); }
.apm-step.done .apm-step-num { background: var(--apm-up); color: var(--apm-surface); }
.apm-step.done .apm-step-num::after { content: '\\2713'; font-size: var(--ql-t-11, .6875rem); }
.apm-panels { flex: 1; min-height: 0; overflow-y: auto; margin: 0 -8px; padding: 4px 8px; }
.apm-panels::-webkit-scrollbar { width: 6px; }
.apm-panels::-webkit-scrollbar-thumb { background: var(--apm-line-strong); border-radius: 3px; }
.apm-panel { animation: apmFadeIn var(--ql-m-move, 400ms) ease; }
@keyframes apmFadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
.apm-form-panel { background: var(--apm-surface); border: 1px solid var(--apm-line); border-radius: var(--ql-r-3, 16px); padding: 16px; margin-bottom: 10px; }
.apm-form-group { margin-bottom: 14px; }
.apm-form-group:last-child { margin-bottom: 0; }
.apm-label { display: block; font-size: var(--ql-t-12, .75rem); font-weight: 600; color: var(--apm-text); margin-bottom: 6px; }
.apm-req { color: var(--apm-down); }
.apm-input, .apm-textarea {
  width: 100%; background: var(--apm-bg); min-height: 44px;
  border: 1px solid var(--apm-line-strong); border-radius: var(--ql-r-2, 12px);
  padding: 10px 12px; font-size: var(--ql-t-14, .875rem); font-family: inherit; color: var(--apm-text);
  outline: none; transition: border-color var(--ql-m-fast, 160ms), box-shadow var(--ql-m-fast, 160ms);
}
.apm-input:focus-visible, .apm-textarea:focus-visible { outline: 2px solid var(--apm-focus); outline-offset: 1px; }
.apm-input.error { border-color: var(--apm-down); }
.apm-textarea { resize: none; min-height: 64px; line-height: 1.4; }
.apm-help { font-size: var(--ql-t-11, .6875rem); color: var(--apm-muted); margin-top: 5px; }
.apm-row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 14px; }
.apm-price-wrap { position: relative; }
.apm-price-wrap .apm-prefix { position: absolute; left: 13px; top: 22px; transform: translateY(-50%); color: var(--apm-muted); font-size: var(--ql-t-14, .875rem); pointer-events: none; }
.apm-price-wrap .apm-input { padding-left: 26px; }
.apm-dropzone {
  position: relative;
  border: 1.5px dashed var(--apm-line-strong); border-radius: var(--ql-r-3, 16px);
  padding: 22px 14px; text-align: center; background: var(--apm-bg);
  display: flex; flex-direction: column; align-items: center; gap: 8px;
  cursor: pointer; transition: background var(--ql-m-fast, 160ms), border-color var(--ql-m-fast, 160ms);
}
.apm-dropzone.drag { border-color: var(--apm-text); background: var(--apm-surface-2); }
.apm-dropzone:focus-within { outline: 2px solid var(--apm-focus); outline-offset: 2px; }
.apm-file { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.apm-dd-icon { color: var(--apm-text); }
.apm-dd-text { font-size: var(--ql-t-12, .75rem); color: var(--apm-muted); }
.apm-dd-btn {
  background: var(--apm-surface); border: 1px solid var(--apm-line-strong); border-radius: var(--ql-r-pill, 999px);
  padding: 10px 16px; font-size: var(--ql-t-12, .75rem); font-weight: 500; color: var(--apm-text);
  box-shadow: var(--ql-ring, 0 1px 2px rgba(17,17,16,.05));
}
.apm-preview-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(72px, 1fr)); gap: 8px; margin-top: 12px; }
.apm-preview { aspect-ratio: 1; border-radius: var(--ql-r-1, 8px); background-color: var(--apm-surface-2); background-size: cover; background-position: center; position: relative; overflow: hidden; }
.apm-preview-remove {
  position: absolute; top: 2px; right: 2px;
  width: 44px; height: 44px; background: transparent; border: none; cursor: pointer;
  display: flex; align-items: flex-start; justify-content: flex-end; padding: 4px;
  font-size: 0; color: transparent;
}
.apm-preview-remove::after {
  content: 'x'; width: 20px; height: 20px; border-radius: 50%;
  background: var(--apm-accent); color: var(--apm-on-accent);
  display: flex; align-items: center; justify-content: center; font-size: var(--ql-t-12, .75rem); line-height: 1;
}
.apm-toggle-row {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 10px 0; border-top: 1px solid var(--apm-line);
}
.apm-toggle-row:first-child { border-top: none; padding-top: 0; }
.apm-toggle-row:last-child { padding-bottom: 0; }
.apm-toggle-name { font-size: var(--ql-t-14, .875rem); font-weight: 500; }
.apm-toggle-desc { font-size: var(--ql-t-11, .6875rem); color: var(--apm-muted); margin-top: 2px; }
.apm-toggle {
  width: 44px; height: 44px; border: none; background: transparent; padding: 0; cursor: pointer;
  position: relative; flex-shrink: 0; border-radius: var(--ql-r-pill, 999px);
}
.apm-toggle::before {
  content: ''; position: absolute; left: 0; top: 10px; width: 44px; height: 24px; border-radius: var(--ql-r-pill, 999px);
  background: var(--apm-surface-3); transition: background var(--ql-m-fast, 160ms);
  box-shadow: inset 0 0 0 1px var(--apm-line);
}
.apm-toggle::after {
  content: ''; position: absolute; left: 3px; top: 13px;
  width: 18px; height: 18px; border-radius: 50%; background: var(--apm-surface);
  transition: transform var(--ql-m-fast, 160ms); box-shadow: 0 1px 3px color-mix(in srgb, var(--apm-text) 35%, transparent);
}
.apm-toggle.on::before { background: var(--apm-accent); }
.apm-toggle.on::after { transform: translateX(20px); background: var(--apm-on-accent); }
.apm-bottom-help { font-size: var(--ql-t-11, .6875rem); color: var(--apm-muted); margin: 0; line-height: 1.4; }
.apm-success { text-align: center; padding: 12px 8px 4px; }
.apm-success-icon {
  width: 56px; height: 56px; border-radius: 50%;
  background: var(--ql-up-wash, rgba(11,110,77,.09)); color: var(--apm-up);
  margin: 0 auto 14px; display: flex; align-items: center; justify-content: center;
  animation: apmPop var(--ql-m-move, 400ms) cubic-bezier(0.16, 1, 0.3, 1);
}
@keyframes apmPop { 0% { transform: scale(0); } 100% { transform: scale(1); } }
.apm-success-title { font-family: var(--ql-font-display, var(--ql-font, Inter, sans-serif)); font-size: var(--ql-t-20, 1.25rem); font-weight: 600; letter-spacing: -0.02em; }
.apm-success-desc { font-size: var(--ql-t-13, .8125rem); color: var(--apm-muted); margin-top: 6px; }
.apm-summary {
  margin: 18px 0 0; padding: 14px 16px; background: var(--apm-surface-2);
  border-radius: var(--ql-r-3, 16px); text-align: left; font-size: var(--ql-t-12, .75rem);
}
.apm-summary dt { color: var(--apm-muted); font-weight: 500; margin-top: 8px; }
.apm-summary dt:first-child { margin-top: 0; }
.apm-summary dd { color: var(--apm-text); font-weight: 600; margin: 2px 0 0; }
.apm-compare { color: var(--apm-muted); font-weight: 500; text-decoration: line-through; }
.apm-footer { display: flex; gap: 8px; align-items: center; margin-top: 14px; flex-shrink: 0; }
.apm-btn {
  min-height: 44px; padding: 0 18px; border-radius: var(--ql-r-pill, 999px);
  font-size: var(--ql-t-13, .8125rem); font-weight: 600; cursor: pointer; border: none;
  font-family: inherit; transition: background var(--ql-m-fast, 160ms), transform var(--ql-m-press, 150ms);
  display: flex; align-items: center; justify-content: center; gap: 6px;
}
.apm-btn:active:not(:disabled) { transform: scale(0.97); }
.apm-btn:disabled { opacity: 0.6; cursor: not-allowed; }
.apm-btn-draft { background: var(--apm-surface-2); color: var(--apm-text); box-shadow: inset 0 0 0 1px var(--apm-line); }
.apm-btn-draft:hover:not(:disabled) { background: var(--apm-surface-3); }
.apm-btn-primary { background: var(--apm-accent); color: var(--apm-on-accent); flex: 1; box-shadow: 0 6px 14px -6px color-mix(in srgb, var(--apm-text) 55%, transparent); }
.apm-btn-primary:hover:not(:disabled) { background: color-mix(in srgb, var(--apm-accent) 86%, var(--apm-bg)); }
.apm-btn-danger { background: var(--apm-down); color: var(--apm-surface); flex: 1; }
.apm-btn-back { background: transparent; color: var(--apm-muted); }
.apm-btn-back:hover:not(:disabled) { color: var(--apm-text); background: var(--apm-surface-2); }
.apm-discard-text { flex: 1; font-size: var(--ql-t-13, .8125rem); font-weight: 500; }
.apm-btn:focus-visible, .apm-close:focus-visible, .apm-step:focus-visible, .apm-toggle:focus-visible, .apm-preview-remove:focus-visible {
  outline: 2px solid var(--apm-focus); outline-offset: 2px;
}
.apm-toast {
  position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%);
  background: var(--apm-accent); color: var(--apm-on-accent);
  padding: 12px 18px; border-radius: var(--ql-r-pill, 999px);
  font-size: var(--ql-t-13, .8125rem); font-weight: 500;
  box-shadow: var(--apm-lift);
  z-index: 1001; pointer-events: none;
  display: flex; align-items: center; gap: 8px;
  animation: apmToast var(--ql-m-move, 400ms) cubic-bezier(0.16, 1, 0.3, 1);
}
.apm-inline .apm-toast { position: absolute; }
@keyframes apmToast { from { opacity: 0; transform: translateX(-50%) translateY(16px); } to { opacity: 1; transform: translateX(-50%) translateY(0); } }
@media (max-width: 520px) {
  .apm-scrim { padding: 12px; }
  .apm-inner { padding: 18px 18px 20px; }
  .apm-step-label { display: none; }
}
@media (max-width: 380px) { .apm-row-2 { grid-template-columns: 1fr; } }
@media (prefers-reduced-motion: reduce) {
  .apm-panel, .apm-success-icon, .apm-toast { animation: none !important; }
  .apm-scrim *, .apm-scrim *::before, .apm-scrim *::after { transition: none !important; }
}
`;

export function Demo() {
  const [open, setOpen] = useState(true);
  const [last, setLast] = useState<string>('');
  return (
    <div style={{ minHeight: 800, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, boxSizing: 'border-box', width: '100%' }}>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          style={{ minHeight: 44, padding: '0 22px', borderRadius: 'var(--ql-r-pill, 999px)', border: 'none', cursor: 'pointer', background: 'var(--ql-accent, #111110)', color: 'var(--ql-on-accent, #faf9f6)', font: 'inherit', fontWeight: 600 }}
        >
          New product
        </button>
      )}
      {last && !open && <div style={{ color: 'var(--ql-text-3, #6d6b64)', fontSize: 'var(--ql-t-13, .8125rem)' }}>Last published: {last}</div>}
      <AddProductModal
        inline
        open={open}
        onClose={() => setOpen(false)}
        onPublish={p => setLast(p.name)}
        initial={{ name: 'Starter dashboard kit', description: 'A tidy set of components for building dashboards.', category: 'Component kit' }}
      />
    </div>
  );
}
