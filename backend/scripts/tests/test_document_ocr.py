"""Run through runpy from the Core working directory."""
import io
import unittest
from unittest.mock import patch
from fastapi import HTTPException
from pypdf import PdfWriter
from src.services.document_studio import extract_document
from src.services.document_ocr import recognize_pdf

class DocumentOCRTests(unittest.TestCase):
    def pdf(self):
        writer=PdfWriter();writer.add_blank_page(width=100,height=100)
        output=io.BytesIO();writer.write(output);return output.getvalue()

    def test_scan_requests_background_ocr(self):
        with self.assertRaises(HTTPException) as caught:
            extract_document('scan.pdf',self.pdf())
        self.assertEqual(caught.exception.detail,'OCR_REQUIRED')

    def test_text_pdf_does_not_call_ocr(self):
        with patch('pypdf._page.PageObject.extract_text',return_value='Historical source with enough selectable text.'), patch('src.services.document_ocr.recognize_pdf') as ocr:
            text,chunks=extract_document('text.pdf',self.pdf())
        ocr.assert_not_called()
        self.assertEqual(text,''.join(c['text'] for c in chunks))

    def test_scan_preserves_recognized_text(self):
        with patch('src.services.document_ocr.recognize_pdf',return_value=['Lịch sử Việt Nam.']):
            text,chunks=extract_document('scan.pdf',self.pdf(),ocr=True)
        self.assertEqual(text,'Lịch sử Việt Nam.')
        self.assertEqual(chunks[0]['text'],text)

    def test_missing_binary_is_actionable_error(self):
        with patch('src.services.document_ocr.subprocess.run',side_effect=FileNotFoundError):
            with self.assertRaises(HTTPException) as caught:
                recognize_pdf(self.pdf(),[''],[0])
        self.assertIn('trang 1',caught.exception.detail)

    def test_empty_ocr_not_accepted(self):
        with patch('src.services.document_ocr.recognize_pdf',return_value=['']):
            with self.assertRaises(HTTPException):
                extract_document('scan.pdf',self.pdf(),ocr=True)

    def test_short_text_remains_usable(self):
        self.assertEqual(extract_document('short.txt','Lịch sử'.encode())[0],'Lịch sử')

if __name__=='__main__':unittest.main()
