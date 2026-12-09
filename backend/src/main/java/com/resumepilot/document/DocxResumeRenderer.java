package com.resumepilot.document;

import com.resumepilot.document.ResumeRenderModel.*;
import org.apache.poi.xwpf.usermodel.*;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.*;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigInteger;

@Component
public class DocxResumeRenderer {

    private static final long LETTER_WIDTH_TWIPS = 12240L;

    public byte[] render(ResumeRenderModel model) {
        try (XWPFDocument doc = new XWPFDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            TemplateStyle style = model.style();
            long marginTwips = Math.round(style.marginInches() * 1440.0);
            long contentWidthTwips = LETTER_WIDTH_TWIPS - (2 * marginTwips);
            String fontFamily = style.serifFont() ? "Times New Roman" : "Calibri";

            configurePageMargins(doc, marginTwips);

            // Header: Full Name
            XWPFParagraph namePara = doc.createParagraph();
            namePara.setAlignment(style.centeredHeader() ? ParagraphAlignment.CENTER : ParagraphAlignment.LEFT);
            namePara.setSpacingBefore(0);
            namePara.setSpacingAfter(40);
            XWPFRun nameRun = namePara.createRun();
            nameRun.setText(model.fullName());
            nameRun.setBold(true);
            nameRun.setFontFamily(fontFamily);
            nameRun.setFontSize(18);
            nameRun.setColor(style.accentHex());

            // Contact Line
            if (!model.contactItems().isEmpty()) {
                XWPFParagraph contactPara = doc.createParagraph();
                contactPara.setAlignment(style.centeredHeader() ? ParagraphAlignment.CENTER : ParagraphAlignment.LEFT);
                contactPara.setSpacingBefore(0);
                contactPara.setSpacingAfter(140);
                XWPFRun contactRun = contactPara.createRun();
                contactRun.setText(String.join("  |  ", model.contactItems()));
                contactRun.setFontFamily(fontFamily);
                contactRun.setFontSize(9);
                contactRun.setColor(style.secondaryHex());
            }

            // Professional Summary
            if (model.professionalSummary() != null && !model.professionalSummary().isBlank()) {
                String summaryTitle = model.summaryHeading() != null && !model.summaryHeading().isBlank()
                        ? model.summaryHeading()
                        : "PROFESSIONAL SUMMARY";
                addSectionHeading(doc, summaryTitle, style, fontFamily);
                XWPFParagraph sumPara = doc.createParagraph();
                sumPara.setSpacingBefore(40);
                sumPara.setSpacingAfter(120);
                XWPFRun sumRun = sumPara.createRun();
                sumRun.setText(model.professionalSummary());
                sumRun.setFontFamily(fontFamily);
                sumRun.setFontSize(Math.round(style.bodySizePt()));
                sumRun.setColor("1E293B");
            }

            // Sections
            for (RenderSection section : model.sections()) {
                String headingText = section.title() != null ? section.title().toUpperCase() : "SECTION";
                addSectionHeading(doc, headingText, style, fontFamily);

                for (String flat : section.flatLines()) {
                    XWPFParagraph p = doc.createParagraph();
                    p.setSpacingBefore(20);
                    p.setSpacingAfter(50);
                    int colonIdx = "SKILLS".equalsIgnoreCase(section.sectionType()) ? flat.indexOf(':') : -1;
                    if (colonIdx > 0) {
                        XWPFRun labelRun = p.createRun();
                        labelRun.setText(flat.substring(0, colonIdx + 1) + " ");
                        labelRun.setBold(true);
                        labelRun.setFontFamily(fontFamily);
                        labelRun.setFontSize(Math.round(style.bodySizePt()));
                        labelRun.setColor("0F172A");

                        XWPFRun valRun = p.createRun();
                        valRun.setText(flat.substring(colonIdx + 1).trim());
                        valRun.setFontFamily(fontFamily);
                        valRun.setFontSize(Math.round(style.bodySizePt()));
                        valRun.setColor("1E293B");
                    } else {
                        XWPFRun run = p.createRun();
                        run.setText("\u2022  " + flat);
                        run.setFontFamily(fontFamily);
                        run.setFontSize(Math.round(style.bodySizePt()));
                        run.setColor("1E293B");
                    }
                }

                for (RenderEntry entry : section.entries()) {
                    XWPFParagraph titlePara = doc.createParagraph();
                    titlePara.setSpacingBefore(80);
                    titlePara.setSpacingAfter(20);
                    setKeepNextSafe(titlePara);
                    addRightTabStop(titlePara, contentWidthTwips);

                    XWPFRun titleRun = titlePara.createRun();
                    titleRun.setText(entry.primaryHeading() != null ? entry.primaryHeading() : "");
                    titleRun.setBold(true);
                    titleRun.setFontFamily(fontFamily);
                    titleRun.setFontSize(Math.round(style.bodySizePt() + 0.5f));
                    titleRun.setColor("0F172A");

                    if (entry.dateRange() != null && !entry.dateRange().isBlank()) {
                        XWPFRun tabRun = titlePara.createRun();
                        tabRun.addTab();
                        XWPFRun dateRun = titlePara.createRun();
                        dateRun.setText(entry.dateRange());
                        dateRun.setFontFamily(fontFamily);
                        dateRun.setFontSize(9);
                        dateRun.setColor(style.secondaryHex());
                    }

                    if (entry.secondaryMeta() != null && !entry.secondaryMeta().isBlank()) {
                        XWPFParagraph metaPara = doc.createParagraph();
                        metaPara.setSpacingBefore(0);
                        metaPara.setSpacingAfter(30);
                        setKeepNextSafe(metaPara);
                        XWPFRun metaRun = metaPara.createRun();
                        metaRun.setText(entry.secondaryMeta());
                        metaRun.setItalic(true);
                        metaRun.setFontFamily(fontFamily);
                        metaRun.setFontSize(Math.round(style.bodySizePt()));
                        metaRun.setColor(style.secondaryHex());
                    }

                    if (entry.subDescription() != null && !entry.subDescription().isBlank()) {
                        XWPFParagraph descPara = doc.createParagraph();
                        descPara.setSpacingBefore(0);
                        descPara.setSpacingAfter(30);
                        XWPFRun descRun = descPara.createRun();
                        descRun.setText(entry.subDescription());
                        descRun.setFontFamily(fontFamily);
                        descRun.setFontSize(Math.round(style.bodySizePt()));
                        descRun.setColor("334155");
                    }

                    for (String bullet : entry.bullets()) {
                        XWPFParagraph bulletPara = doc.createParagraph();
                        bulletPara.setIndentationLeft(300);
                        bulletPara.setIndentationHanging(160);
                        bulletPara.setSpacingBefore(10);
                        bulletPara.setSpacingAfter(25);
                        XWPFRun bRun = bulletPara.createRun();
                        bRun.setText("\u2022  " + bullet);
                        bRun.setFontFamily(fontFamily);
                        bRun.setFontSize(Math.round(style.bodySizePt()));
                        bRun.setColor("1E293B");
                    }

                    if (entry.techLine() != null && !entry.techLine().isBlank()) {
                        XWPFParagraph techPara = doc.createParagraph();
                        techPara.setSpacingBefore(10);
                        techPara.setSpacingAfter(60);
                        XWPFRun techRun = techPara.createRun();
                        techRun.setText(entry.techLine());
                        techRun.setItalic(true);
                        techRun.setFontFamily(fontFamily);
                        techRun.setFontSize(9);
                        techRun.setColor(style.secondaryHex());
                    }
                }
            }

            doc.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Failed to generate DOCX resume document", e);
        }
    }

    private void configurePageMargins(XWPFDocument doc, long marginTwips) {
        CTSectPr sectPr = doc.getDocument().getBody().isSetSectPr()
                ? doc.getDocument().getBody().getSectPr()
                : doc.getDocument().getBody().addNewSectPr();
        CTPageSz pgSz = sectPr.isSetPgSz() ? sectPr.getPgSz() : sectPr.addNewPgSz();
        pgSz.setW(BigInteger.valueOf(LETTER_WIDTH_TWIPS));
        pgSz.setH(BigInteger.valueOf(15840L));

        CTPageMar pageMar = sectPr.isSetPgMar() ? sectPr.getPgMar() : sectPr.addNewPgMar();
        BigInteger m = BigInteger.valueOf(marginTwips);
        pageMar.setTop(m);
        pageMar.setBottom(m);
        pageMar.setLeft(m);
        pageMar.setRight(m);
    }

    private void addSectionHeading(XWPFDocument doc, String heading, TemplateStyle style, String fontFamily) {
        XWPFParagraph p = doc.createParagraph();
        p.setSpacingBefore(140);
        p.setSpacingAfter(60);
        setKeepNextSafe(p);

        CTPPr ppr = ensurePPr(p);
        CTPBdr pbdr = ppr.isSetPBdr() ? ppr.getPBdr() : ppr.addNewPBdr();
        CTBorder bottom = pbdr.addNewBottom();
        bottom.setVal(STBorder.SINGLE);
        bottom.setSz(BigInteger.valueOf(6));
        bottom.setSpace(BigInteger.valueOf(3));
        bottom.setColor(style.accentHex());

        XWPFRun run = p.createRun();
        run.setText(heading);
        run.setBold(true);
        run.setFontFamily(fontFamily);
        run.setFontSize(Math.round(style.headingSizePt()));
        run.setColor(style.accentHex());
    }

    private CTPPr ensurePPr(XWPFParagraph paragraph) {
        return paragraph.getCTP().isSetPPr()
                ? paragraph.getCTP().getPPr()
                : paragraph.getCTP().addNewPPr();
    }

    private void setKeepNextSafe(XWPFParagraph paragraph) {
        ensurePPr(paragraph);
        paragraph.setKeepNext(true);
    }

    private void addRightTabStop(XWPFParagraph paragraph, long positionTwips) {
        CTPPr ppr = ensurePPr(paragraph);
        CTTabs tabs = ppr.isSetTabs() ? ppr.getTabs() : ppr.addNewTabs();
        CTTabStop tab = tabs.addNewTab();
        tab.setVal(STTabJc.RIGHT);
        tab.setPos(BigInteger.valueOf(positionTwips));
    }
}
