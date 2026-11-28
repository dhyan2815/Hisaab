import { useTranslation } from 'react-i18next';
import { DatePickerModal, TimePickerModal, registerTranslation } from 'react-native-paper-dates';
import i18n, { LANGUAGES } from '../i18n';
import { localDateToYmd, ymdToLocalDate } from '../lib/dates';

// Picker strings come from our own i18n files, so en and gu stay in one place.
for (const lng of LANGUAGES) {
  registerTranslation(lng, () => {
    const t = i18n.getFixedT(lng);
    return {
      save: t('common.save'),
      selectSingle: t('picker.selectDate'),
      selectMultiple: t('picker.selectDate'),
      selectRange: t('picker.selectDate'),
      notAccordingToDateFormat: (format) => t('picker.badFormat', { format }),
      mustBeHigherThan: (date) => t('picker.after', { date }),
      mustBeLowerThan: (date) => t('picker.before', { date }),
      mustBeBetween: (start, end) => t('picker.between', { start, end }),
      dateIsDisabled: t('picker.dateIsDisabled'),
      previous: t('picker.previous'),
      next: t('picker.next'),
      typeInDate: t('picker.typeInDate'),
      pickDateFromCalendar: t('picker.pickDateFromCalendar'),
      close: t('picker.close'),
      hour: t('picker.hour'),
      minute: t('picker.minute'),
    };
  });
}

type PickerProps = { visible: boolean; onDismiss: () => void };

/** Paper-styled calendar. Takes and returns an IST day as 'yyyy-MM-dd'. */
export function IstDatePicker({ visible, value, onConfirm, onDismiss }: PickerProps & {
  value: string; onConfirm: (ymd: string) => void;
}) {
  const { i18n: { language } } = useTranslation();
  return (
    <DatePickerModal
      locale={language}
      mode="single"
      visible={visible}
      date={ymdToLocalDate(value)}
      onDismiss={onDismiss}
      onConfirm={({ date }) => (date ? onConfirm(localDateToYmd(date)) : onDismiss())}
    />
  );
}

/** Paper-styled clock. Takes and returns IST wall-clock time as 'HH:mm'. */
export function IstTimePicker({ visible, value, onConfirm, onDismiss }: PickerProps & {
  value: string; onConfirm: (hhmm: string) => void;
}) {
  const { t, i18n: { language } } = useTranslation();
  const [h, m] = value.split(':').map(Number);
  return (
    <TimePickerModal
      locale={language}
      label={t('picker.selectTime')}
      cancelLabel={t('common.cancel')}
      confirmLabel={t('common.save')}
      visible={visible}
      hours={h}
      minutes={m}
      onDismiss={onDismiss}
      onConfirm={({ hours, minutes }) => onConfirm(`${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`)}
    />
  );
}
