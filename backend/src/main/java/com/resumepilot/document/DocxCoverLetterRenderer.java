package com.resumepilot.document;

import com.resumepilot.document.ResumeRenderModel.TemplateStyle;
import org.apache.poi.xwpf.usermodel.*;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.*;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigInteger;

@Component
public class DocxCoverLetterRenderer {

    private static final long LETTER_WIDTH_TWIPS = 12240L;

    public byte[] render(CoverLetterRenderModel model) {
        try (XWPFDocument doc = new XWPFDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            TemplateStyle style = model.style();
            long marginTwips = Math.round(Math.max(0.75f, style.marginInches()) * 1440.0);
            String fontFamily = style.serifFont() ? "Times New Roman" : "Calibri";
            int bodyFontSize = Math.round(Math.max(10.0f, style.bodySizePt()));

            configurePageMargins(doc, marginTwips);

            // Sender Header: Name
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

            // Sender Contact Row + subtle accent bottom border
            XWPFParagraph contactPara = doc.createParagraph();
            contactPara.setAlignment(style.centeredHeader() ? ParagraphAlignment.CENTER : ParagraphAlignment.LEFT);
            contactPara.setSpacingBefore(0);
            contactPara.setSpacingAfter(200);
            addBottomAccentBorder(contactPara, style.accentHex());
            if (!model.contactItems().isEmpty()) {
                XWPFRun contactRun = contactPara.createRun();
                contactRun.setText(String.join("  |  ", model.contactItems()));
                contactRun.setFontFamily(fontFamily);
                contactRun.setFontSize(9);
                contactRun.setColor(style.secondaryHex());
            }

            // Date
            if (model.letterDate() != null && !model.letterDate().isBlank()) {
                XWPFParagraph datePara = doc.createParagraph();
                datePara.setAlignment(ParagraphAlignment.LEFT);
                datePara.setSpacingBefore(80);
                datePara.setSpacingAfter(140);
                XWPFRun dateRun = datePara.createRun();
                dateRun.setText(model.letterDate());
                dateRun.setFontFamily(fontFamily);
                dateRun.setFontSize(bodyFontSize);
                dateRun.setColor(style.secondaryHex());
            }

            // Recipient Block
            if (model.recipientLines() != null && !model.recipientLines().isEmpty()) {
                for (int i = 0; i < model.recipientLines().size(); i++) {
                    String line = model.recipientLines().get(i);
                    boolean last = i == model.recipientLines().size() - 1;
                    XWPFParagraph recPara = doc.createParagraph();
                    recPara.setSpacingBefore(0);
                    recPara.setSpacingAfter(last ? 180 : 20);
                    XWPFRun recRun = recPara.createRun();
                    recRun.setText(line);
                    recRun.setFontFamily(fontFamily);
                    recRun.setFontSize(bodyFontSize);
                    recRun.setColor(i == 0 ? "0F172A" : "334155");
                    if (i == 0) {
                        recRun.setBold(true);
                    }
                }
            }

            // Subject Line
            if (model.subjectLine() != null && !model.subjectLine().isBlank()) {
                XWPFParagraph subjPara = doc.createParagraph();
                subjPara.setSpacingBefore(40);
                subjPara.setSpacingAfter(160);
                setKeepNextSafe(subjPara);
                XWPFRun subjRun = subjPara.createRun();
                subjRun.setText(model.subjectLine());
                subjRun.setBold(true);
                subjRun.setFontFamily(fontFamily);
                subjRun.setFontSize(bodyFontSize + 1);
                subjRun.setColor(style.accentHex());
            }

            // Salutation
            if (model.salutation() != null && !model.salutation().isBlank()) {
                XWPFParagraph salPara = doc.createParagraph();
                salPara.setSpacingBefore(40);
                salPara.setSpacingAfter(140);
                setKeepNextSafe(salPara);
                XWPFRun salRun = salPara.createRun();
                salRun.setText(model.salutation());
                salRun.setFontFamily(fontFamily);
                salRun.setFontSize(bodyFontSize);
                salRun.setColor("0F172A");
            }

            // Opening Paragraph
            addBodyParagraph(doc, model.openingParagraph(), fontFamily, bodyFontSize);

            // Body Paragraphs
            if (model.bodyParagraphs() != null) {
                for (String body : model.bodyParagraphs()) {
                    addBodyParagraph(doc, body, fontFamily, bodyFontSize);
                }
            }

            // Closing Paragraph
            addBodyParagraph(doc, model.closingParagraph(), fontFamily, bodyFontSize);

            // Sign-off & Signature
            if (model.signOff() != null && !model.signOff().isBlank()) {
                XWPFParagraph signPara = doc.createParagraph();
                signPara.setSpacingBefore(120);
                signPara.setSpacingAfter(180);
                setKeepNextSafe(signPara);
                XWPFRun signRun = signPara.createRun();
                signRun.setText(model.signOff());
                signRun.setFontFamily(fontFamily);
                signRun.setFontSize(bodyFontSize);
                signRun.setColor("1E293B");
            }

            if (model.signatureName() != null && !model.signatureName().isBlank()) {
                XWPFParagraph sigPara = doc.createParagraph();
                sigPara.setSpacingBefore(40);
                sigPara.setSpacingAfter(0);
                XWPFRun sigRun = sigPara.createRun();
                sigRun.setText(model.signatureName());
                sigRun.setBold(true);
                sigRun.setFontFamily(fontFamily);
                sigRun.setFontSize(bodyFontSize + 1);
                sigRun.setColor("0F172A");
            }

            doc.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Failed to generate DOCX cover letter document", e);
        }
    }

    private void addBodyParagraph(XWPFDocument doc, String text, String fontFamily, int fontSize) {
        if (text == null || text.isBlank()) {
            return;
        }
        XWPFParagraph para = doc.createParagraph();
        para.setSpacingBefore(0);
        para.setSpacingAfter(140);
        para.setSpacingBetween(1.18);
        XWPFRun run = para.createRun();
        run.setText(text.trim());
        run.setFontFamily(fontFamily);
        run.setFontSize(fontSize);
        run.setColor("1E293B");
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

    private void addBottomAccentBorder(XWPFParagraph paragraph, String accentHex) {
        CTPPr ppr = paragraph.getCTP().isSetPPr()
                ? paragraph.getCTP().getPPr()
                : paragraph.getCTP().addNewPPr();
        CTPBdr pbdr = ppr.isSetPBdr() ? ppr.getPBdr() : ppr.addNewPBdr();
        CTBorder bottom = pbdr.addNewBottom();
        bottom.setVal(STBorder.SINGLE);
        bottom.setSz(BigInteger.valueOf(8));
        bottom.setSpace(BigInteger.valueOf(8));
        bottom.setColor(accentHex);
    }

    private void setKeepNextSafe(XWPFParagraph paragraph) {
        if (!paragraph.getCTP().isSetPPr()) {
            paragraph.getCTP().addNewPPr();
        }
        paragraph.setKeepNext(true);
    }
}

