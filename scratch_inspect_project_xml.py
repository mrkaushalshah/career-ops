import zipfile
import xml.etree.ElementTree as ET

docx_path = r"d:\Projects\career-ops\templates\Samir_Singh_logituit_resume.docx"

try:
    with zipfile.ZipFile(docx_path) as z:
        doc_xml = z.read("word/document.xml")
        root = ET.fromstring(doc_xml)
        ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
        
        tables = root.findall(".//w:tbl", ns)
        table4 = tables[3]
        
        print("--- Table 4 XML Structure ---")
        rows = table4.findall(".//w:tr", ns)
        for r_idx, row in enumerate(rows):
            cells = row.findall(".//w:tc", ns)
            print(f"Row {r_idx+1} has {len(cells)} cells")
            # For cell 2, print paragraph tags
            if len(cells) > 1:
                cell2 = cells[1]
                ps = cell2.findall(".//w:p", ns)
                print(f"  Cell 2 has {len(ps)} paragraphs")
                for p_idx, p in enumerate(ps):
                    p_text = "".join(t.text for t in p.findall(".//w:t", ns) if t.text)
                    print(f"    P{p_idx+1}: {p_text[:100]}...")
except Exception as e:
    print("Error:", e)
