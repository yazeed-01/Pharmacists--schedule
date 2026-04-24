import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import { ScheduleMonth, Employee } from '../types';
import { ALL_EMPLOYEES } from '../constants/employees';
import { generatePDFHtml } from './pdfTemplate';

export async function generatePDF(schedule: ScheduleMonth, language: 'en' | 'ar', employees?: Employee[]): Promise<void> {
  const html = generatePDFHtml(schedule, employees && employees.length > 0 ? employees : ALL_EMPLOYEES, language);
  const fileName = `schedule_${schedule.month}_${schedule.year}`;

  try {
    // Use expo-print to generate PDF
    const { uri } = await Print.printToFileAsync({ html });

    // Share via system share sheet
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: language === 'ar' ? `مشاركة جدول ${schedule.month}/${schedule.year}` : `Share Schedule ${schedule.month}/${schedule.year}`,
        UTI: 'com.adobe.pdf',
      });
    } else {
      // Fallback: just print
      await Print.printAsync({ html });
    }
  } catch (error: any) {
    // If printToFile not available, try direct print
    try {
      await Print.printAsync({ html });
    } catch (printError: any) {
      throw new Error(
        language === 'ar'
          ? 'لا يمكن تصدير PDF: ' + (printError.message || String(printError))
          : 'Cannot export PDF: ' + (printError.message || String(printError))
      );
    }
  }
}