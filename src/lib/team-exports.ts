export function downloadTeamBlob(blob: Blob, filename: string) {
  const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),30000);
}
export async function exportTeamPdf(title:string, headers:string[], rows:(string|number)[][], filename:string) {
  const [{jsPDF},{default:autoTable}]=await Promise.all([import('jspdf'),import('jspdf-autotable')]);
  const doc=new jsPDF({orientation:'landscape'}); doc.setFontSize(16); doc.text(title,14,16);
  autoTable(doc,{head:[headers],body:rows,startY:24,styles:{fontSize:8,overflow:'linebreak'},margin:14});
  downloadTeamBlob(doc.output('blob'),filename);
}
export async function exportTeamExcel(headers:string[], rows:(string|number)[][], filename:string) {
  const {default:ExcelJS}=await import('exceljs'); const workbook=new ExcelJS.Workbook(); const sheet=workbook.addWorksheet('Prestations');
  sheet.addRow(headers); rows.forEach(row=>sheet.addRow(row)); sheet.getRow(1).font={bold:true}; sheet.columns.forEach(c=>{c.width=22;});
  const bytes=await workbook.xlsx.writeBuffer(); downloadTeamBlob(new Blob([new Uint8Array(bytes)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),filename);
}