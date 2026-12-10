import { useEffect } from 'react';
import { X } from 'lucide-react';

export type LegalDocType = 'privacy' | 'terms' | null;

interface LegalModalProps {
  docType: LegalDocType;
  onClose: () => void;
}

export function LegalModal({ docType, onClose }: LegalModalProps) {
  useEffect(() => {
    if (!docType) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [docType, onClose]);

  if (!docType) return null;

  const isPrivacy = docType === 'privacy';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#E2E8F0] rounded-lg max-w-2xl w-full max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-4">
          <h2 id="legal-modal-title" className="text-lg font-semibold text-[#0F172A]">
            {isPrivacy
              ? 'Политика обработки и хранения данных'
              : 'Пользовательское соглашение (публичная оферта)'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть документ"
            className="p-2 text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-md transition-colors duration-150"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-5 overflow-y-auto space-y-4 text-sm text-[#334155] leading-relaxed">
          {isPrivacy ? (
            <>
              <p className="text-xs text-[#64748B]">
                Редакция от 10.12.2026 · Приложение «ФинУчёт»
              </p>
              <section className="space-y-1.5">
                <h3 className="font-semibold text-[#0F172A]">1. Какие данные обрабатываются</h3>
                <p>
                  Приложение хранит исключительно те сведения, которые вы вносите самостоятельно: названия и типы кошельков, категории доходов и расходов, месячные лимиты бюджетов и записи транзакций с комментариями. При входе через учётную запись Google также используется ваш идентификатор пользователя (UID) и отображаемое имя для разделения доступа.
                </p>
              </section>
              <section className="space-y-1.5">
                <h3 className="font-semibold text-[#0F172A]">2. Режимы хранения данных</h3>
                <p>
                  В гостевом режиме все записи сохраняются локально в хранилище вашего браузера (localStorage) и не передаются на внешние серверы. При авторизации через Google данные синхронизируются с базой Cloud Firestore в изолированном разделе вашего UID, защищённом правилами доступа на стороне сервера.
                </p>
              </section>
              <section className="space-y-1.5">
                <h3 className="font-semibold text-[#0F172A]">3. Передача третьим лицам и экспорт</h3>
                <p>
                  Ваши финансовые записи не продаются, не передаются рекламным сетям и не используются для сторонней аналитики. Вы можете в любой момент выгрузить полную копию данных в форматах Excel (.xlsx) или CSV, а также удалить отдельные кошельки, категории, бюджеты и транзакции.
                </p>
              </section>
            </>
          ) : (
            <>
              <p className="text-xs text-[#64748B]">
                Редакция от 10.12.2026 · Условия использования сервиса «ФинУчёт»
              </p>
              <section className="space-y-1.5">
                <h3 className="font-semibold text-[#0F172A]">1. Предмет соглашения</h3>
                <p>
                  Сервис «ФинУчёт» предоставляется пользователю на безвозмездной основе («как есть») как инструмент персонального финансового учёта: ведения кошельков, классификации доходов и расходов, контроля месячных бюджетов, построения графиков и экспорта таблиц.
                </p>
              </section>
              <section className="space-y-1.5">
                <h3 className="font-semibold text-[#0F172A]">2. Ограничение ответственности</h3>
                <p>
                  Приложение не является банковской организацией, платёжным агрегатором или налоговым консультантом. Курсы пересчёта валют в сводной аналитике носят справочный характер. Ответственность за корректность вносимых сумм, дат и своевременное резервное копирование отчётов лежит на пользователе.
                </p>
              </section>
              <section className="space-y-1.5">
                <h3 className="font-semibold text-[#0F172A]">3. Порядок прекращения использования</h3>
                <p>
                  Пользователь вправе прекратить использование сервиса в любой момент, выгрузив накопленные записи через встроенный экспорт в Excel или CSV и очистив локальное хранилище либо удалив созданные записи в облачной учётной записи.
                </p>
              </section>
            </>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-[#E2E8F0] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-white bg-[#0F5C4D] hover:bg-[#0B463B] rounded-md transition-colors duration-150"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>
  );
}
