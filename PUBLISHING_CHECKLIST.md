# Publishing Checklist

Upload this whole folder:

```text
web_roi_extractor_app
```

Required files for the page to work:

- `index.html`
- `styles.css`
- `app.js`
- `model-config.js`
- `assets/demo_case.png`

Optional but useful files:

- `README.md`
- `docs/model_formula_summary.md`
- `docs/dicom_audit.csv`
- `examples/demo_roi_result.json`

Before public display:

- Confirm that the DICOM images used for live demonstration do not contain patient name, patient ID, accession number, or other identifying burned-in annotations.
- Use single-frame grayscale B-mode ultrasound DICOM for ROI radiomics extraction.
- Avoid using color Doppler or cine-loop files for the radiomics score.
- If the webpage is hosted outside a local intranet, test it in Chrome or Edge with one non-identifiable sample DICOM first.

Recommended manuscript wording:

```text
A web-based research interface was implemented to support DICOM upload, B-mode image display, editable semi-automatic primary-tumor ROI generation, ROI mask export, ROI-derived radiomics score calculation, and clinical-first fusion-risk display.
```
