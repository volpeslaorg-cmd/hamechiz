import { useState, type CSSProperties, type FormEvent } from 'react';
import { useApp, type AreaInput } from '../state';
import ConfirmModal from '../components/ConfirmModal';
import { faNum } from '../lib/date';
import { goalText, toNumber } from '../lib/format';
import type { Area, AreaType } from '../types';

const EMOJIS = [
  '🏃', '📚', '😴', '💼', '💰', '🧘', '💧', '🥗',
  '😊', '🎯', '🎨', '🎸', '🧠', '💪', '🙏', '❤️',
  '🌱', '🚶', '✍️', '🛏️', '☀️', '📵', '🚭', '🧹',
];

const COLORS = ['#60a5fa', '#38bdf8', '#22d3ee', '#818cf8', '#a78bfa', '#34d399', '#fbbf24', '#fb7185'];

const TYPES: { id: AreaType; label: string; hint: string }[] = [
  { id: 'count', label: 'عدد دارد', hint: 'مثلاً دقیقه، صفحه یا قدم' },
  { id: 'score', label: 'امتیاز ۱ تا ۱۰', hint: 'مثلاً حال دل یا کیفیت روز' },
  { id: 'toggle', label: 'انجام شد یا نه', hint: 'فقط بله یا خیر' },
];

interface FormState {
  name: string;
  icon: string;
  color: string;
  type: AreaType;
  unit: string;
  target: string;
}

const EMPTY_FORM: FormState = {
  name: '',
  icon: '🎯',
  color: '#60a5fa',
  type: 'count',
  unit: '',
  target: '30',
};

export default function Areas() {
  const app = useApp();
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState<Area | null>(null);

  const openNew = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError('');
    setFormOpen(true);
  };

  const openEdit = (area: Area) => {
    setEditingId(area.id);
    setForm({
      name: area.name,
      icon: area.icon,
      color: area.color,
      type: area.type,
      unit: area.unit,
      target: String(area.target),
    });
    setError('');
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setError('');
  };

  const pickType = (type: AreaType) => {
    setForm((f) => ({
      ...f,
      type,
      target: type === 'toggle' ? '1' : type === 'score' ? '10' : f.type === 'count' ? f.target : '30',
      unit: type === 'count' ? f.unit : '',
    }));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) {
      setError('یک نام برای زمینه بنویس.');
      return;
    }
    let target = 1;
    let unit = '';
    if (form.type === 'count') {
      target = toNumber(form.target);
      if (!Number.isFinite(target) || target <= 0) {
        setError('هدف روزانه باید یک عدد بیشتر از صفر باشد.');
        return;
      }
      unit = form.unit.trim() || 'واحد';
    } else if (form.type === 'score') {
      target = 10;
    }

    const input: AreaInput = { name, icon: form.icon, color: form.color, type: form.type, unit, target };
    if (editingId) {
      app.updateArea(editingId, input);
      app.notify('زمینه ویرایش شد ✓');
    } else {
      app.addArea(input);
      app.notify('زمینه اضافه شد ✓');
    }
    closeForm();
  };

  const countEntries = (areaId: string) => app.entries.filter((e) => e.areaId === areaId).length;
  const deletingCount = deleting ? countEntries(deleting.id) : 0;

  return (
    <div className="page">
      <div className="section-head">
        <div>
          <h2>زمینه‌های زندگی</h2>
          <p className="muted small">هر چیزی که می‌خواهی پیگیری کنی اینجا تعریف کن.</p>
        </div>
        {!formOpen && (
          <button type="button" className="btn btn-sm btn-primary" onClick={openNew}>
            + زمینه جدید
          </button>
        )}
      </div>

      {formOpen && (
        <form className="card form-card" onSubmit={submit}>
          <h3 className="form-title">{editingId ? 'ویرایش زمینه' : 'زمینه جدید'}</h3>

          <div className="field">
            <label htmlFor="area-name">نام زمینه</label>
            <input
              id="area-name"
              className="input"
              type="text"
              maxLength={30}
              placeholder="مثلاً ورزش، درس، خواب"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </div>

          <div className="field">
            <label>شکلک</label>
            <div className="emoji-grid">
              {EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className={form.icon === emoji ? 'emoji active' : 'emoji'}
                  aria-label={`شکلک ${emoji}`}
                  aria-pressed={form.icon === emoji}
                  onClick={() => setForm((f) => ({ ...f, icon: emoji }))}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>رنگ</label>
            <div className="swatches">
              {COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={form.color === color ? 'swatch active' : 'swatch'}
                  style={{ '--c': color } as CSSProperties}
                  aria-label={`رنگ ${color}`}
                  aria-pressed={form.color === color}
                  onClick={() => setForm((f) => ({ ...f, color }))}
                />
              ))}
            </div>
          </div>

          <div className="field">
            <label>چه جور چیزی است؟</label>
            <div className="type-options">
              {TYPES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={form.type === t.id ? 'type-option active' : 'type-option'}
                  aria-pressed={form.type === t.id}
                  onClick={() => pickType(t.id)}
                >
                  <span className="type-option-label">{t.label}</span>
                  <span className="muted small">{t.hint}</span>
                </button>
              ))}
            </div>
          </div>

          {form.type === 'count' && (
            <div className="two-col">
              <div className="field">
                <label htmlFor="area-unit">واحد</label>
                <input
                  id="area-unit"
                  className="input"
                  type="text"
                  maxLength={20}
                  placeholder="مثلاً دقیقه، صفحه، قدم"
                  value={form.unit}
                  onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
                />
              </div>
              <div className="field">
                <label htmlFor="area-target">هدف روزانه</label>
                <input
                  id="area-target"
                  className="input"
                  inputMode="decimal"
                  autoComplete="off"
                  value={form.target}
                  onChange={(e) => setForm((f) => ({ ...f, target: e.target.value }))}
                />
              </div>
            </div>
          )}

          {form.type === 'score' && (
            <p className="hint">هر روز به خودت از ۱ تا ۱۰ امتیاز می‌دهی. هدف کامل، ۱۰ است.</p>
          )}
          {form.type === 'toggle' && (
            <p className="hint">فقط ثبت می‌کنی که آن کار را انجام دادی یا نه.</p>
          )}

          <div className="preview-row">
            <span
              className="area-icon"
              style={{ background: `${form.color}22`, color: form.color }}
              aria-hidden="true"
            >
              {form.icon}
            </span>
            <div>
              <div className="preview-name">{form.name.trim() || 'نام زمینه'}</div>
              <div className="muted small">
                {form.type === 'count'
                  ? `هدف روزانه: ${form.target.trim() || '؟'} ${form.unit.trim() || ''}`
                  : form.type === 'score'
                    ? 'امتیاز ۱ تا ۱۰'
                    : 'انجام شد یا نه'}
              </div>
            </div>
          </div>

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}

          <div className="row">
            <button type="submit" className="btn btn-primary">
              {editingId ? 'ذخیره تغییرها' : 'اضافه کن'}
            </button>
            <button type="button" className="btn" onClick={closeForm}>
              لغو
            </button>
          </div>
        </form>
      )}

      {app.areas.length === 0 ? (
        !formOpen && (
          <div className="card empty">
            <p>هنوز زمینه‌ای نداری.</p>
            <p className="muted small">با دکمه «زمینه جدید» اولین زمینه‌ات را بساز.</p>
          </div>
        )
      ) : (
        <div className="card area-list">
          {app.areas.map((area) => (
            <div key={area.id} className="area-item">
              <span
                className="area-icon"
                style={{ background: `${area.color}22`, color: area.color }}
                aria-hidden="true"
              >
                {area.icon}
              </span>
              <div className="area-item-body">
                <div className="area-item-name">{area.name}</div>
                <div className="muted small">
                  {goalText(area)} · {faNum(countEntries(area.id))} ثبت
                </div>
              </div>
              <div className="area-item-actions">
                <button type="button" className="btn btn-xs" onClick={() => openEdit(area)}>
                  ویرایش
                </button>
                <button
                  type="button"
                  className="btn btn-xs btn-danger-ghost"
                  onClick={() => setDeleting(area)}
                >
                  حذف
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={deleting !== null}
        title={deleting ? `حذف «${deleting.name}»؟` : ''}
        message={
          deleting
            ? deletingCount > 0
              ? `این زمینه و ${faNum(deletingCount)} ثبت مربوط به آن برای همیشه پاک می‌شوند.`
              : 'این زمینه پاک می‌شود. ثبتی برای آن نداری.'
            : ''
        }
        confirmLabel="حذف کن"
        danger
        onConfirm={() => {
          if (deleting) {
            app.removeArea(deleting.id);
            app.notify('زمینه حذف شد');
            if (editingId === deleting.id) closeForm();
          }
          setDeleting(null);
        }}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
