import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ComplaintItem } from '../types';
import { formatDate } from './StatusLabel';

function safeCell(val: unknown): string {
  const s = String(val ?? '');
  // Guard against spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(s)) {
    return `'${s}`;
  }
  return s;
}

function escapeXml(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Generates an Excel-compatible SpreadsheetML (.xls) workbook directly in the browser
 * with a formatted header row and safe XML/formula escaping.
 */
export function exportComplaintsToExcel(
  complaints: ComplaintItem[],
  filename = 'SCMS-Complaints-Report.xls'
) {
  const headers = [
    'Tracking ID',
    'Title',
    'Category',
    'Student',
    'Student ID',
    'Campus',
    'Course',
    'Batch',
    'Class Timing',
    'Trainer',
    'Priority',
    'Status',
    'Department',
    'Date',
    'Resolution',
  ];

  const rows = complaints.map((c) => [
    c.trackingId,
    c.title,
    c.category,
    c.isAnonymous ? 'Anonymous' : c.studentName,
    c.isAnonymous ? 'PROTECTED' : c.studentCode,
    c.campusName,
    c.courseName,
    c.batchNumber,
    c.classTiming,
    c.trainerName || 'N/A',
    c.priority,
    c.status,
    c.assignedDepartmentName || 'Unassigned',
    formatDate(c.complaintDate),
    c.resolutionDetails || '',
  ]);

  const xmlHeaderRow = `<Row>${headers
    .map(
      (h) =>
        `<Cell ss:StyleID="hdr"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`
    )
    .join('')}</Row>`;

  const xmlBodyRows = rows
    .map(
      (row) =>
        `<Row>${row
          .map(
            (cell) =>
              `<Cell><Data ss:Type="String">${escapeXml(safeCell(cell))}</Data></Cell>`
          )
          .join('')}</Row>`
    )
    .join('');

  const workbookXml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="hdr">
      <Font ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#0068A5" ss:Pattern="Solid"/>
    </Style>
  </Styles>
  <Worksheet ss:Name="Complaints">
    <Table>
      ${xmlHeaderRow}
      ${xmlBodyRows}
    </Table>
  </Worksheet>
</Workbook>`;

  const blob = new Blob([workbookXml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportComplaintsToPDF(
  complaints: ComplaintItem[],
  heading = 'Saylani Complaint Management System (SCMS) — Report',
  filename = 'SCMS-Complaints-Report.pdf'
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFontSize(14);
  doc.setTextColor(0, 104, 165);
  doc.text(heading, 40, 40);
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated ${new Date().toLocaleString()} · Total Records: ${complaints.length}`, 40, 56);

  autoTable(doc, {
    startY: 70,
    styles: { fontSize: 8, cellPadding: 5 },
    headStyles: { fillColor: [0, 104, 165], textColor: 255 },
    head: [['Tracking ID', 'Title', 'Category', 'Campus', 'Batch', 'Priority', 'Status', 'Date']],
    body: complaints.map((c) => [
      c.trackingId,
      c.title.slice(0, 46),
      c.category.replace(' Complaint', ''),
      c.campusName.replace(' Campus', ''),
      c.batchNumber,
      c.priority,
      c.status,
      formatDate(c.complaintDate),
    ]),
  });

  doc.save(filename);
}
