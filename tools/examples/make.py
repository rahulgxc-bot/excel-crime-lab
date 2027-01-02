"""Builds the three made-up workbooks in examples/. Each one has a single planted mistake.

Needs openpyxl, and LibreOffice to save the calculated results into the files.
Run from the repository root: python tools/examples/make.py
"""
import pathlib
import subprocess
import tempfile
from datetime import date

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

OUT = pathlib.Path("examples")
MONEY = "[>=10000000]##\\,##\\,##\\,##0;[>=100000]##\\,##\\,##0;##,##0"


def sheet(title, heading, columns, widths):
    wb = Workbook()
    ws = wb.active
    ws.title = title
    ws["A1"] = heading
    ws["A1"].font = Font(bold=True, size=14)
    ws["A2"] = "Made-up data"
    ws["A2"].font = Font(italic=True, color="666666")
    for i, (name, width) in enumerate(zip(columns, widths), 1):
        c = ws.cell(4, i, name)
        c.font = Font(bold=True, color="FFFFFF")
        c.fill = PatternFill("solid", fgColor="1F3A4D")
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        ws.column_dimensions[get_column_letter(i)].width = width
    ws.row_dimensions[4].height = 32
    ws.freeze_panes = "A5"
    return wb, ws


def finish(ws, last, total, money, first_money):
    for row in ws.iter_rows(min_row=5, max_row=total, min_col=first_money):
        for c in row:
            if c.column_letter in money:
                c.number_format = MONEY
    for c in ws[total]:
        c.font = Font(bold=True)
        c.border = Border(top=Side(style="thin"), bottom=Side(style="double"))


def gst_bills():
    wb, ws = sheet("Bills", "Sales bills, December 2026",
                   ["Bill no.", "Date", "Customer", "Taxable value", "GST %", "CGST", "SGST", "Bill total"],
                   [12, 12, 24, 14, 8, 12, 12, 14])
    bills = [(1, "Asha Traders", 42000, 18), (2, "Bluebell Stores", 18500, 5), (4, "Chandan Electricals", 76000, 18),
             (5, "Deepak Hardware", 23400, 18), (8, "Everest Kirana", 12800, 5), (9, "Falcon Papers", 31500, 18),
             (11, "Gulmohar Cafe", 9600, 5), (14, "Harbour Tools", 58200, 18), (16, "Indigo Prints", 84500, 18),
             (18, "Jasmine Boutique", 27300, 5), (21, "Kaveri Agencies", 65400, 18), (23, "Lotus Stationers", 14900, 18),
             (28, "Mango Mart", 36700, 5), (30, "Neelam Furnishing", 49800, 18)]
    for i, (day, who, value, rate) in enumerate(bills):
        r = 5 + i
        # The planted mistake: this amount was pasted in as text.
        ws.append([f"B-{101 + i}", date(2026, 12, day), who, str(value) if who == "Indigo Prints" else value, rate / 100,
                   f"=D{r}*E{r}/2", f"=D{r}*E{r}/2", f"=D{r}+F{r}+G{r}"])
        ws.cell(r, 2).number_format = "dd-mmm-yy"
        ws.cell(r, 5).number_format = "0%"
        ws.cell(r, 4).alignment = Alignment(horizontal="right")
    last, total = 4 + len(bills), 5 + len(bills)
    ws.cell(total, 3, "Total")
    for col in "DFGH":
        ws[f"{col}{total}"] = f"=SUM({col}5:{col}{last})"
    finish(ws, last, total, "DFGH", 4)
    return wb


def salaries():
    wb, ws = sheet("December", "Salary sheet, December 2026",
                   ["Name", "Role", "Monthly salary", "Days in month", "Days paid", "Earned salary", "Advance taken", "Net pay"],
                   [18, 18, 14, 10, 10, 14, 12, 14])
    people = [("Anil", "Store manager", 46500, 31, 0), ("Bina", "Accounts", 37200, 31, 2000), ("Charu", "Sales", 27900, 29, 0),
              ("Dev", "Sales", 27900, 31, 3000), ("Esha", "Sales", 24800, 30, 0), ("Farid", "Driver", 21700, 31, 1500),
              ("Gita", "Packing", 18600, 28, 0), ("Hari", "Packing", 18600, 21, 0), ("Indu", "Packing", 18600, 31, 1000),
              ("Jai", "Helper", 15500, 30, 0), ("Kiran", "Helper", 15500, 31, 500), ("Lata", "Cleaning", 12400, 31, 0)]
    for i, (name, role, pay, days, advance) in enumerate(people):
        r = 5 + i
        # The planted mistake: a full month typed over the formula for someone paid for 21 days.
        earned = pay if name == "Hari" else f"=C{r}/D{r}*E{r}"
        ws.append([name, role, pay, 31, days, earned, advance, f"=F{r}-G{r}"])
    last, total = 4 + len(people), 5 + len(people)
    ws.cell(total, 1, "Total")
    for col in "CFGH":
        ws[f"{col}{total}"] = f"=SUM({col}5:{col}{last})"
    finish(ws, last, total, "CFGH", 3)
    return wb


def stock():
    wb, ws = sheet("Stock", "Stock on 31 December 2026",
                   ["Item", "Opening qty", "Bought", "Sold", "Returned to supplier", "Closing qty", "Cost each", "Stock value"],
                   [24, 10, 10, 10, 12, 10, 10, 14])
    items = [("LED bulb 9 W", 320, 500, 610, 20, 85), ("LED bulb 12 W", 180, 300, 355, 5, 110), ("Tube light", 90, 150, 172, 8, 240),
             ("Ceiling fan", 42, 60, 71, 2, 1450), ("Table fan", 25, 40, 38, 3, 1180), ("Extension board", 110, 200, 246, 12, 320),
             ("Switch, 6 A", 800, 1000, 1260, 40, 28), ("Socket, 16 A", 260, 300, 395, 15, 74), ("Wire roll, 90 m", 48, 80, 93, 30, 1650),
             ("MCB, 32 A", 75, 120, 133, 6, 210), ("Door bell", 64, 50, 81, 4, 165), ("Geyser, 15 L", 12, 24, 27, 1, 5200)]
    for i, (name, opening, bought, sold, returned, cost) in enumerate(items):
        r = 5 + i
        # The planted mistake: one row forgets the goods returned to the supplier.
        closing = f"=B{r}+C{r}-D{r}" + ("" if name.startswith("Wire") else f"-E{r}")
        ws.append([name, opening, bought, sold, returned, closing, cost, f"=F{r}*G{r}"])
    last, total = 4 + len(items), 5 + len(items)
    ws.cell(total, 1, "Total")
    ws[f"H{total}"] = f"=SUM(H5:H{last})"
    finish(ws, last, total, "GH", 2)
    return wb


OUT.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    for name, build in {"gst-bills": gst_bills, "salary-sheet": salaries, "stock-sheet": stock}.items():
        raw = pathlib.Path(tmp) / f"{name}.xlsx"
        build().save(raw)
        subprocess.run(["soffice", "--headless", "--convert-to", "xlsx:Calc MS Excel 2007 XML", "--outdir", str(OUT), str(raw)],
                       check=True, capture_output=True)
        print("built", OUT / raw.name)
