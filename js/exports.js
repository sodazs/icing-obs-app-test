// Export functionality
const exports = {
    exportExcel() {
        const history = archive.selected();
        if (history.length === 0) { utils.showToast('无数据可导出'); return; }

        if (typeof XLSX === 'undefined' || !XLSX.utils) { transfer.table(); return; }
        const flatData = exportRows(history);
        const ws = XLSX.utils.json_to_sheet(flatData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "覆冰记录");
        const bytes = XLSX.write(wb, {bookType:'xlsx', type:'array'});
        return deliverFile(new Blob([bytes], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}), '覆冰观测数据.xlsx');
    },


    exportPDF() {
        const history = archive.selected();
        if (history.length === 0) { utils.showToast('无数据可导出'); return; }
        const { jsPDF } = window.jspdfapplyPlugin;
        // applyPlugin(jsPDF);
        const doc = new jsPDF();
      
        doc.text("Ice Observation Report", 14, 20);
        const tableColumn = ["Time", "Type", "Location", "Density", "Thickness (mm)"];
        const tableRows = history.map(item => [
            item.timestamp.replace('T', ' '),
            item.iceType || '-',
            item.location.desc || 'N/A',
            item.results.density.toFixed(3),
            item.results.standardThickness.toFixed(1)
        ]);
        doc.autoTable({ head: [tableColumn], body: tableRows, startY: 30 });
        doc.save("ice_observation_report.pdf");
    },

    exportKML() {
        const history = archive.selected();
        if (history.length === 0) { utils.showToast('无数据可导出'); return; }

        let kmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>覆冰观测数据</name>
    <description>导出时间: ${new Date().toLocaleString()}</description>
    <Style id="icePoint">
      <IconStyle>
        <scale>1.1</scale>
        <Icon><href>http://maps.google.com/mapfiles/kml/paddle/blu-circle.png</href></Icon>
      </IconStyle>
    </Style>`;

        let hasValidCoords = false;
        history.forEach(item => {
            const lat = Number(item.location.lat);
            const lng = Number(item.location.lng);
            
            if (validPoint(item)) {
                hasValidCoords = true;
                const name = item.location.desc || `观测点 ${item.id}`;
                const desc = `
                    <b>时间:</b> ${new Date(item.timestamp).toLocaleString()}<br>
                    <b>类别:</b> ${escapeHTML(item.iceType)}<br>
                    <b>标准冰厚:</b> ${item.results.standardThickness.toFixed(2)} mm<br>
                    <b>覆冰密度:</b> ${item.results.density.toFixed(3)} g/cm³<br>
                    <b>气温:</b> ${escapeHTML(item.env.temp || 'N/A')}°C
                `.trim();

                kmlContent += `
    <Placemark>
      <name>${escapeHTML(name)}</name>
      <styleUrl>#icePoint</styleUrl>
      <description><![CDATA[${desc}]]></description>
      <Point>
        <coordinates>${lng},${lat},0</coordinates>
      </Point>
    </Placemark>`;
            }
        });

        kmlContent += `
  </Document>
</kml>`;

        if (!hasValidCoords) {
            alert("现有记录中没有有效的经纬度信息，无法生成有效的KML地图点。");
            return;
        }

        const blob = new Blob([kmlContent], { type: 'application/vnd.google-earth.kml+xml' });
        return deliverFile(blob, `覆冰分布_${new Date().toISOString().slice(0,10)}.kml`);
    }
}
function exportRows(history) {
        return history.map(item => ({
            时间: new Date(item.timestamp).toLocaleString(),
            覆冰类别: item.iceType,
            观测批次: item.batchId ?? "",
            数据确认提示: (item.qualityWarnings||[]).join("；"),
            组号: item.groupNo ?? "",
            位置描述: item.location.desc,
            纬度: item.location.lat,
            经度: item.location.lng,
            '海拔(m)': item.location.altitude ?? '',
            海拔来源: item.location.altitudeSource ?? '',
            观测对象: item.observation?.object ?? '',
            对象说明: item.observation?.note ?? '',
            '观测高度(m)': item.observation?.height ?? '',
            高度录入方式: item.observation?.heightSource ?? '', 
            气温: item.env.temp,
            风速: item.env.windSpeed,
            风向: item.env.windDir,
            长径: item.measurements.longD,
            短径: item.measurements.shortD,
            线径: item.measurements.wireD,
            每米冰重: Number(item.measurements.length)>0 ? item.results.netWeight*100/Number(item.measurements.length) : null,
            覆冰密度: item.results.density,
            标准冰厚: item.results.standardThickness
        }));

}
async function deliverFile(blob, filename) {
    if (/MicroMessenger/i.test(navigator.userAgent)) {
        try {
            const file = new File([blob], filename, {type:blob.type});
            if (navigator.share && navigator.canShare && navigator.canShare({files:[file]})) {
                await navigator.share({files:[file]});
                utils.showToast('已交给系统分享'); return;
            }
        } catch(e) { if(e.name==='AbortError') return; }
        document.getElementById('export-dialog').hidden=true;
        transfer.backup('微信可能不支持文件分享。请复制备份，在系统浏览器打开同一网页，恢复后再导出。');
        return;
    }
    const url=URL.createObjectURL(blob), a=document.createElement('a');
    a.href=url; a.download=filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    utils.showToast('已请求下载，请检查浏览器下载列表');
}
