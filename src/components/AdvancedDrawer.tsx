import React from 'react';
import { X, RotateCcw } from 'lucide-react';
import { RigParams } from '../types/rig';

interface AdvancedDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  rig: RigParams;
  onChangeParam: (key: keyof RigParams, value: number) => void;
  onReset: () => void;
}

interface SliderSpec {
  key: keyof RigParams;
  label: string;
  min: number;
  max: number;
  step: number;
}

const SLIDER_GROUPS: { title: string; items: SliderSpec[] }[] = [
  {
    title: 'سر و شدت حالت',
    items: [
      { key: 'headYaw', label: 'چرخش افقی سر (Yaw)', min: -1, max: 1, step: 0.01 },
      { key: 'headPitch', label: 'بالا / پایین سر (Pitch)', min: -1, max: 1, step: 0.01 },
      { key: 'headRoll', label: 'کج شدن سر (Roll)', min: -1, max: 1, step: 0.01 },
      { key: 'intensity', label: 'شدت کل میمیک', min: 0.2, max: 1.8, step: 0.05 },
    ],
  },
  {
    title: 'چشم‌ها و نگاه (چپ / راست جدا)',
    items: [
      { key: 'eyeOpenL', label: 'باز بودن چشم راست تصویر', min: 0, max: 1.4, step: 0.02 },
      { key: 'eyeOpenR', label: 'باز بودن چشم چپ تصویر', min: 0, max: 1.4, step: 0.02 },
      { key: 'squintL', label: 'جمع شدن پلک پایین (راست)', min: 0, max: 1, step: 0.02 },
      { key: 'squintR', label: 'جمع شدن پلک پایین (چپ)', min: 0, max: 1, step: 0.02 },
      { key: 'gazeX', label: 'نگاه افقی', min: -1, max: 1, step: 0.02 },
      { key: 'gazeY', label: 'نگاه عمودی', min: -1, max: 1, step: 0.02 },
    ],
  },
  {
    title: 'ابروها (چپ / راست جدا)',
    items: [
      { key: 'browL', label: 'ابروی راست تصویر', min: -1, max: 1, step: 0.02 },
      { key: 'browR', label: 'ابروی چپ تصویر', min: -1, max: 1, step: 0.02 },
      { key: 'browFurrow', label: 'گره بین ابرو (اخم)', min: 0, max: 1, step: 0.02 },
    ],
  },
  {
    title: 'دهان، فک و گونه‌ها',
    items: [
      { key: 'smileL', label: 'گوشه لب راست تصویر', min: -1, max: 1, step: 0.02 },
      { key: 'smileR', label: 'گوشه لب چپ تصویر', min: -1, max: 1, step: 0.02 },
      { key: 'jawOpen', label: 'باز شدن فک / دهان', min: 0, max: 1, step: 0.02 },
      { key: 'mouthWidth', label: 'عرض دهان / غنچه', min: -0.6, max: 0.6, step: 0.02 },
      { key: 'smirk', label: 'پوزخند نامتقارن', min: -1, max: 1, step: 0.02 },
      { key: 'noseScrunch', label: 'جمع شدن بینی', min: 0, max: 1, step: 0.02 },
      { key: 'cheekL', label: 'گونه راست تصویر', min: 0, max: 1, step: 0.02 },
      { key: 'cheekR', label: 'گونه چپ تصویر', min: 0, max: 1, step: 0.02 },
    ],
  },
];

export const AdvancedDrawer: React.FC<AdvancedDrawerProps> = ({
  isOpen,
  onClose,
  rig,
  onChangeParam,
  onReset,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-start bg-black/50 backdrop-blur-xs" onClick={onClose}>
      <div
        className="w-full max-w-md h-full bg-[#13151B] border-l border-white/10 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#F2F0EC]">تنظیمات دقیق چهره</h2>
            <p className="text-[11px] text-[#989BA6]">کنترل مجزا برای چپ و راست</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onReset}
              className="min-h-[38px] px-3 rounded-lg bg-[#1A1D25] border border-white/10 text-xs text-[#F2F0EC] hover:border-white/25 flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#E87A5D]" />
              <span>ریست</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="بستن"
              className="min-h-[38px] min-w-[38px] rounded-lg bg-[#1A1D25] text-[#989BA6] hover:text-white flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-6">
          {/* Kimia 6-Angle Reference Sheet */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#F2F0EC]">مرجع ۶ زاویه کیمیا (قفل هویت)</span>
              <span className="text-[10px] text-[#989BA6]">Kimia-Sheet-6Angle-1</span>
            </div>
            <div className="rounded-xl overflow-hidden border border-white/10 bg-[#0B0C0F]">
              <img
                src="/assets/aistudio/Kimia-Sheet-6Angle-1_6c226c9c.jpg"
                alt="شیت ۶ زاویه کیمیا"
                referrerPolicy="no-referrer"
                className="w-full h-auto object-cover"
              />
            </div>
          </div>

          {SLIDER_GROUPS.map((group) => (
            <div key={group.title} className="flex flex-col gap-3">
              <h3 className="text-xs font-semibold text-[#E87A5D] border-b border-white/8 pb-1.5">
                {group.title}
              </h3>
              <div className="flex flex-col gap-3">
                {group.items.map((item) => {
                  const val = rig[item.key];
                  return (
                    <label key={item.key} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#F2F0EC]">{item.label}</span>
                        <span className="font-mono-tabular text-[#989BA6]">{val.toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        className="studio-slider"
                        min={item.min}
                        max={item.max}
                        step={item.step}
                        value={val}
                        onChange={(e) => onChangeParam(item.key, Number(e.target.value))}
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
