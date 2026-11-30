from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    BaseDocTemplate, Frame, PageTemplate, Paragraph, Spacer, PageBreak,
    Table, TableStyle, KeepTogether,
    Image as RLImage,
)

OUT = ROOT / "frontend" / "public" / "guias"
OUT.mkdir(parents=True, exist_ok=True)

NAVY = colors.HexColor("#172554")
ORANGE = colors.HexColor("#F97316")
INK = colors.HexColor("#202A3B")
MUTED = colors.HexColor("#526174")
PALE = colors.HexColor("#FFF7ED")
RULE = colors.HexColor("#D9E1EA")

FONT = "Helvetica"
FONT_BOLD = "Helvetica-Bold"
font_candidates = [
    (Path("C:/Windows/Fonts/arial.ttf"), Path("C:/Windows/Fonts/arialbd.ttf")),
    (Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"), Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")),
]
for regular, bold in font_candidates:
    if regular.exists() and bold.exists():
        pdfmetrics.registerFont(TTFont("SismoSans", str(regular)))
        pdfmetrics.registerFont(TTFont("SismoSans-Bold", str(bold)))
        FONT, FONT_BOLD = "SismoSans", "SismoSans-Bold"
        break

styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name="GuideTitle", fontName=FONT_BOLD, fontSize=25, leading=29, textColor=NAVY, spaceAfter=5))
styles.add(ParagraphStyle(name="GuideIntro", fontName=FONT, fontSize=10, leading=14, textColor=MUTED, spaceAfter=11))
styles.add(ParagraphStyle(name="GuideSection", fontName=FONT_BOLD, fontSize=12, leading=15, textColor=NAVY, spaceBefore=8, spaceAfter=4, keepWithNext=True))
styles.add(ParagraphStyle(name="GuideBullet", fontName=FONT, fontSize=9.1, leading=12.4, textColor=INK, leftIndent=13, firstLineIndent=-9, spaceAfter=3.2))
styles.add(ParagraphStyle(name="GuideNote", fontName=FONT, fontSize=8.2, leading=11, textColor=MUTED))
styles.add(ParagraphStyle(name="GuideSource", fontName=FONT, fontSize=7.4, leading=9.5, textColor=MUTED, spaceAfter=1))
styles.add(ParagraphStyle(name="GuideLabel", fontName=FONT_BOLD, fontSize=8.3, leading=11, textColor=NAVY))

GUIDES = [
    {
        "phase": "ANTES",
        "image": "antes",
        "slug": "antes-del-sismo",
        "title": "Prepárate antes de un sismo",
        "intro": "Un plan sencillo y practicado ayuda a tomar decisiones con calma. Adapta estas acciones a tu vivienda, trabajo, estudio y necesidades familiares.",
        "callout": "OBJETIVO · Dejar listas rutas, contactos y suministros antes de que ocurra el movimiento.",
        "sections": [
            ("Prepara tu espacio", [
                "Fija estantes, televisores y muebles altos; coloca los objetos pesados en estantes bajos.",
                "Identifica sitios que te protejan de objetos que caen, lejos de ventanas y muebles inestables. Define rutas de salida y una zona de reunión exterior.",
                "En edificios diseñados y construidos con normas sismorresistentes, identifica zonas interiores seguras y rutas señalizadas; no asumas que una estructura es segura solo por su apariencia.",
                "En viviendas de adobe o autoconstrucción, identifica antes una salida despejada y un área exterior segura. En laderas, evita rutas junto a taludes y zonas con caída de rocas.",
                "Aprende cómo cerrar gas, agua y electricidad. Hazlo solo si sabes cómo y puedes hacerlo sin exponerte.",
            ]),
            ("Organiza a tu hogar", [
                "Acuerda un contacto fuera del hogar, un punto de encuentro y cómo comunicarse si las líneas están congestionadas.",
                "Prepara una mochila accesible con agua, alimentos no perecederos, medicamentos, linterna, radio y pilas, botiquín, silbato, cargador, documentos y artículos de higiene.",
                "Incluye necesidades de niñas y niños, personas mayores, personas con discapacidad y mascotas. Practiquen qué hacer y revisen los suministros periódicamente.",
            ]),
        ],
        "writein": ["Punto de encuentro", "Contacto fuera del hogar", "Persona de apoyo"],
        "tip": "Practica el movimiento: agáchate, cúbrete y sujétate. No esperes a sentir un sismo para decidir dónde protegerte.",
        "sources": [
            ("Observatorio San Calixto · Qué hacer en caso de sismo", "https://www.osc.org.bo/index.php/es/cultura/que-hacer-sismo-menu"),
            ("SENAPRED · Sismos", "https://senapred.cl/sismos/"),
            ("USGS · Prepare for an earthquake", "https://www.usgs.gov/programs/earthquake-hazards/prepare"),
        ],
    },
    {
        "phase": "DURANTE",
        "image": "durante",
        "slug": "durante-el-sismo",
        "title": "Protégete durante un sismo",
        "intro": "Mientras el suelo se mueve, prioriza proteger la cabeza y el cuello. El lugar en el que te encuentras determina cómo actuar.",
        "callout": "RECUERDA · Agáchate, cúbrete y sujétate hasta que termine el movimiento.",
        "sections": [
            ("Si estás dentro de una edificación", [
                "Protégete y afírmate: agáchate bajo una mesa firme, cúbrete la cabeza y el cuello y sujétate. Si no hay mesa, protege cabeza y cuello junto a un elemento firme, lejos de ventanas y objetos que puedan caer.",
                "Aléjate de vidrios, estantes, cables y fachadas. No uses ascensores ni corras hacia las escaleras mientras siga el movimiento.",
            ]),
            ("Si estás en otro lugar", [
                "En la calle, desplázate a un espacio abierto lejos de fachadas, postes, cables y cornisas.",
                "Si conduces, detente con cuidado donde no bloquees el tránsito y lejos de puentes, edificios, árboles y cables. Permanece en el vehículo hasta que pare el movimiento.",
                "En zonas de ladera, mantente atento a caída de rocas o deslizamientos. Sigue instrucciones de las autoridades.",
            ]),
            ("En viviendas vulnerables", [
                "Si estás en una construcción de adobe o autoconstrucción, evacúa inmediatamente durante el sismo, como indica SENAPRED. Al salir, aléjate de fachadas, postes y cables.",
                "En laderas, dirígete a un área exterior alejada de taludes y zonas con caída de rocas. Sigue las instrucciones de las autoridades locales.",
            ]),
        ],
        "writein": [],
        "tip": "No intentes evacuar un edificio mientras tiembla. Al terminar el movimiento, evalúa los riesgos y sal con cuidado si es necesario.",
        "sources": [
            ("SENAPRED · Sismos", "https://senapred.cl/sismos/"),
            ("USGS · What should I do during an earthquake?", "https://www.usgs.gov/faqs/what-should-i-do-during-earthquake?page=1"),
            ("Observatorio San Calixto · Qué hacer en caso de sismo", "https://www.osc.org.bo/index.php/es/cultura/que-hacer-sismo-menu"),
        ],
    },
    {
        "phase": "DESPUÉS",
        "image": "despues",
        "slug": "despues-del-sismo",
        "title": "Cuídate después de un sismo",
        "intro": "El peligro puede continuar después del primer movimiento. Las réplicas y los daños ocultos requieren precaución.",
        "callout": "PRIORIDAD · Atiende lesiones y aléjate de peligros inmediatos sin exponerte.",
        "sections": [
            ("Revisa y protégete", [
                "Espera réplicas. Si vuelve a temblar, agáchate, cúbrete y sujétate.",
                "Ponte zapatos firmes y revisa si tú o alguien cercano está herido. Ayuda solo si es seguro; no muevas a una persona con lesiones graves salvo que haya un peligro inmediato.",
                "Si el edificio está dañado o hay olor a gas, sal por las escaleras cuando sea seguro. No reingreses a una estructura dañada.",
            ]),
            ("Evita riesgos secundarios", [
                "No toques cables caídos. Si sospechas una fuga de gas, no enciendas llamas ni aparatos; cierra la llave solo si sabes hacerlo con seguridad y pide ayuda.",
                "Usa mensajes de texto si las redes están congestionadas. Escucha a las autoridades y consulta fuentes oficiales para recibir instrucciones.",
                "Aléjate de muros, fachadas, postes y zonas inestables. Reporta daños únicamente cuando estés en un lugar seguro.",
                "Dirígete ordenadamente al punto seguro acordado o indicado por las autoridades. Usa linterna; no enciendas fósforos ni uses llamas si sospechas una fuga de gas.",
                "Corta la energía y el gas solo si puedes hacerlo sin riesgo y sabes cómo. No ingreses de nuevo a edificios dañados; espera una evaluación segura.",
            ]),
        ],
        "writein": [],
        "tip": "Para emergencias médicas o peligros inmediatos, contacta a los servicios de emergencia locales. El Observatorio San Calixto publica información sísmica, no reemplaza a los equipos de rescate.",
        "sources": [
            ("SENAPRED · Sismos", "https://senapred.cl/sismos/"),
            ("USGS · What do I do after an earthquake?", "https://www.usgs.gov/faqs/what-do-i-do-after-earthquake"),
            ("Observatorio San Calixto · Qué hacer en caso de sismo", "https://www.osc.org.bo/index.php/es/cultura/que-hacer-sismo-menu"),
        ],
    },
]


def page_chrome(canvas, doc):
    canvas.saveState()
    w, h = letter
    canvas.setFillColor(NAVY)
    canvas.rect(0, h - 17, w, 17, fill=1, stroke=0)
    canvas.setFillColor(ORANGE)
    canvas.rect(0, h - 17, 120, 4, fill=1, stroke=0)
    canvas.setFont(FONT_BOLD, 8)
    canvas.setFillColor(NAVY)
    canvas.drawString(48, h - 38, "SISMOPAZ  /  PREVENCIÓN SÍSMICA")
    canvas.setStrokeColor(RULE)
    canvas.line(48, 35, w - 48, 35)
    canvas.setFont(FONT, 7.4)
    canvas.setFillColor(MUTED)
    canvas.drawString(48, 22, "Guía ciudadana · Bolivia · Material informativo")
    canvas.drawRightString(w - 48, 22, "sismopaz  |  %s" % doc.page)
    canvas.restoreState()


def make_story(guide):
    story = [
        Paragraph(guide["phase"], ParagraphStyle("phase", parent=styles["GuideLabel"], textColor=ORANGE, fontSize=9, spaceAfter=3)),
        Paragraph(guide["title"], styles["GuideTitle"]),
        Paragraph(guide["intro"], styles["GuideIntro"]),
    ]
    illustration = RLImage(str(OUT / ("ilustracion-%s.png" % guide["image"])), width=3.65 * inch, height=3.65 * inch * 2 / 3)
    illustration.hAlign = "CENTER"
    story.extend([illustration, Spacer(1, 8)])
    callout = Table([[Paragraph(guide["callout"], ParagraphStyle("callout", parent=styles["GuideLabel"], textColor=NAVY, leading=12))]], colWidths=[7.18 * inch])
    callout.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), PALE),
        ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#FDBA74")),
        ("LEFTPADDING", (0, 0), (-1, -1), 10), ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 8), ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
    ]))
    story.extend([callout, Spacer(1, 5)])
    for heading, bullets in guide["sections"]:
        story.append(Paragraph(heading, styles["GuideSection"]))
        for bullet in bullets:
            story.append(KeepTogether([Paragraph("•  " + bullet, styles["GuideBullet"])]))
    if guide["writein"]:
        cells = []
        for label in guide["writein"]:
            cells.append(Paragraph("<b>%s</b><br/><br/>________________________________" % label, styles["GuideNote"]))
        fields = Table([cells], colWidths=[7.18 * inch / len(cells)])
        fields.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
            ("BOX", (0, 0), (-1, -1), 0.5, RULE), ("INNERGRID", (0, 0), (-1, -1), 0.5, RULE),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 8), ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 7), ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
        ]))
        story.extend([Spacer(1, 6), fields])
    story.extend([
        Spacer(1, 7),
        Paragraph("<b>Ten presente:</b> " + guide["tip"], styles["GuideNote"]),
        Spacer(1, 7),
        Paragraph("Fuentes consultadas", styles["GuideSection"]),
    ])
    for label, url in guide["sources"]:
        story.append(Paragraph('•  <link href="%s" color="#C2410C">%s</link>' % (url, label), styles["GuideSource"]))
    return story


def build(path, guides):
    doc = BaseDocTemplate(
        str(path), pagesize=letter, title="Guía de prevención sísmica SismoPaz",
        author="SismoPaz", subject="Recomendaciones ciudadanas antes, durante y después de un sismo",
        leftMargin=48, rightMargin=48, topMargin=58, bottomMargin=44,
    )
    frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="body", showBoundary=0)
    doc.addPageTemplates([PageTemplate(id="guide", frames=frame, onPage=page_chrome)])
    story = []
    for idx, guide in enumerate(guides):
        if idx:
            story.append(PageBreak())
        story.extend(make_story(guide))
    doc.build(story)


for item in GUIDES:
    build(OUT / ("guia-%s.pdf" % item["slug"]), [item])
build(OUT / "guia-completa-prevencion-sismica.pdf", GUIDES)
print("PDFs creados en %s" % OUT)
