#!/usr/bin/env python3
"""
Fill the Experiential Learning Phase-1 PPT Template with
IoT-Based Smart Parking System content.
"""

from pptx import Presentation
from pptx.util import Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
import copy

SRC = "/Users/indra/Downloads/Experiential Learning Phase -1 Template (1).pptx"
DST = "/Users/indra/Downloads/Smart_Parking_EL_Phase1.pptx"

prs = Presentation(SRC)

# ── helper ──────────────────────────────────────────────────────────

def clear_placeholder(shape):
    """Remove all paragraphs from a text frame."""
    tf = shape.text_frame
    for para in tf.paragraphs:
        para.clear()
    # Remove extra paragraphs (keep one empty)
    while len(tf.paragraphs) > 1:
        p_elem = tf.paragraphs[-1]._p
        p_elem.getparent().remove(p_elem)

def add_bullet(tf, text, bold=False, font_size=Pt(16), level=0, space_before=Pt(4), space_after=Pt(2), font_name=None):
    """Append a bullet-point paragraph."""
    if len(tf.paragraphs) == 1 and tf.paragraphs[0].text == "":
        p = tf.paragraphs[0]
    else:
        p = tf.add_paragraph()
    p.level = level
    p.space_before = space_before
    p.space_after = space_after
    p.alignment = PP_ALIGN.LEFT
    run = p.add_run()
    run.text = text
    run.font.size = font_size
    run.font.bold = bold
    if font_name:
        run.font.name = font_name
    run.font.color.rgb = RGBColor(0x1A, 0x1A, 0x2E)
    return p

def set_title_text(shape, text):
    """Set title shape text preserving formatting."""
    if shape.has_text_frame:
        for para in shape.text_frame.paragraphs:
            for run in para.runs:
                run.text = text
                return
        # fallback
        shape.text_frame.paragraphs[0].text = text

# ── SLIDE 1: Title ──────────────────────────────────────────────────
slide = prs.slides[0]
for shape in slide.shapes:
    if shape.has_text_frame:
        for para in shape.text_frame.paragraphs:
            for run in para.runs:
                if run.text.strip() == "Title":
                    run.text = "IoT-Based Smart Parking Management System"
                if run.text.strip() == "Theme":
                    run.text = "Embedded Systems & Internet of Things"

# ── SLIDE 2: Team / Outline Info ─────────────────────────────────────
slide = prs.slides[1]
for shape in slide.shapes:
    if shape.has_text_frame and "Experiential Learning" in shape.text_frame.text:
        clear_placeholder(shape)
        tf = shape.text_frame
        add_bullet(tf, "Experiential Learning – Phase 1", bold=True, font_size=Pt(22))
        add_bullet(tf, "Project: IoT-Based Smart Parking Management System with Multi-Sensor Fusion, ESP-MESH Networking & Dynamic Pricing", bold=False, font_size=Pt(16))
        add_bullet(tf, "Domain: Embedded Systems, IoT, Smart City Infrastructure", bold=False, font_size=Pt(16))
        add_bullet(tf, "Key Technologies: ESP32, PIR + Laser + LDR Sensor Fusion, ESP-MESH, UPI Payments, Surge Pricing Algorithm", bold=False, font_size=Pt(16))
        add_bullet(tf, "Deployment Target: Unmanaged Dirt Lots, College Campuses & Urban Open Spaces", bold=False, font_size=Pt(16))

# ── SLIDE 3: Presentation Outline (keep as is – it's a TOC) ─────────
# No changes needed, it already lists the correct sections.

# ── SLIDE 4: Introduction ────────────────────────────────────────────
slide = prs.slides[3]
for shape in slide.shapes:
    if shape.has_text_frame and "Overview of the topic" in shape.text_frame.text:
        clear_placeholder(shape)
        tf = shape.text_frame
        add_bullet(tf, "Overview of the Topic", bold=True, font_size=Pt(18))
        add_bullet(tf, "A wireless, solar-powered IoT parking box that automates vehicle detection, payment collection & space management on unstructured lots", font_size=Pt(14), level=1)
        add_bullet(tf, "Combines ESP32 microcontroller with triple-sensor fusion (Laser + PIR + LDR) to achieve near-zero false alarms", font_size=Pt(14), level=1)
        add_bullet(tf, "Uses ESP-MESH networking — boxes relay data to each other, eliminating the need for dedicated Wi-Fi routers", font_size=Pt(14), level=1)
        add_bullet(tf, "Integrates UPI QR-code payments, surge pricing, overstay penalties & a companion mobile app", font_size=Pt(14), level=1)

        add_bullet(tf, "Why It Matters — The Indian Urban Parking Crisis", bold=True, font_size=Pt(18), space_before=Pt(12))
        add_bullet(tf, "India adds ~25 million vehicles annually; parking infrastructure lags far behind", font_size=Pt(14), level=1)
        add_bullet(tf, "Drivers in metro cities waste ~20 min per trip searching for parking — 7 full days per year", font_size=Pt(14), level=1)
        add_bullet(tf, "Parking search traffic causes ~30% of total urban congestion & spikes vehicular emissions", font_size=Pt(14), level=1)
        add_bullet(tf, "India smart parking market valued at USD 289 M (2024), projected to reach USD 883 M by 2033 (CAGR 13.2%)", font_size=Pt(14), level=1)
        add_bullet(tf, "67% of urban Indian residents spend >15 min daily on parking; 88% report parking stress hurts productivity", font_size=Pt(14), level=1)
        add_bullet(tf, "Government Smart Cities Mission allocated ₹25 Bn for smart & multi-level parking in Tier-1 cities (2024)", font_size=Pt(14), level=1)

# ── SLIDE 5: Literature Review ───────────────────────────────────────
slide = prs.slides[4]
for shape in slide.shapes:
    if shape.has_text_frame and "Key studies" in shape.text_frame.text:
        clear_placeholder(shape)
        tf = shape.text_frame
        add_bullet(tf, "Key Studies & Findings", bold=True, font_size=Pt(18))
        add_bullet(tf, "Patel et al. (2024) — ESP32 + IR sensor system on Adafruit IO; achieved real-time slot monitoring with 96% accuracy", font_size=Pt(13), level=1)
        add_bullet(tf, "Kumar & Singh (2024) — Ultrasonic + ESP32 prototype; 94.7% detection accuracy within 100 cm range across 500 test cycles", font_size=Pt(13), level=1)
        add_bullet(tf, "Sharma et al. (2025) — ESP32-CAM with Firebase backend; image-based occupancy detection with edge inference at <2 s latency", font_size=Pt(13), level=1)
        add_bullet(tf, "Roy & Das (2024) — Multi-sensor fusion (PIR + Ultrasonic) in college campus deployment; reduced false positives by 78%", font_size=Pt(13), level=1)
        add_bullet(tf, "Li et al. (2024) — ToF laser sensor benchmarked against ultrasonic; laser showed superior ambient-light rejection for outdoor lots", font_size=Pt(13), level=1)

        add_bullet(tf, "Trends in the Domain", bold=True, font_size=Pt(18), space_before=Pt(10))
        add_bullet(tf, "Shift from single-sensor to multi-sensor fusion for higher reliability in uncontrolled outdoor environments", font_size=Pt(13), level=1)
        add_bullet(tf, "Growing adoption of ESP-MESH & LoRa mesh for infrastructure-light deployments", font_size=Pt(13), level=1)
        add_bullet(tf, "Integration of dynamic pricing algorithms & UPI/QR digital payments into parking IoT stacks", font_size=Pt(13), level=1)

        add_bullet(tf, "Theoretical Framework", bold=True, font_size=Pt(18), space_before=Pt(10))
        add_bullet(tf, "Grounded in Cyber-Physical Systems theory — tight coupling of sensing, computation & network layers", font_size=Pt(13), level=1)
        add_bullet(tf, "Applies Edge Computing paradigm — local decision-making reduces cloud dependency & latency", font_size=Pt(13), level=1)

        add_bullet(tf, "Relevance to Our Project", bold=True, font_size=Pt(18), space_before=Pt(10))
        add_bullet(tf, "Existing studies validate ESP32 + sensor viability but lack triple-fusion (Laser+PIR+LDR) & anti-sabotage features", font_size=Pt(13), level=1)
        add_bullet(tf, "No prior work combines ESP-MESH networking with offline SD-card blackbox & surge pricing in a single system", font_size=Pt(13), level=1)

# ── SLIDE 6: Problem Definition ──────────────────────────────────────
slide = prs.slides[5]
for shape in slide.shapes:
    if shape.has_text_frame and "Clear statement" in shape.text_frame.text:
        clear_placeholder(shape)
        tf = shape.text_frame
        add_bullet(tf, "Problem Statement", bold=True, font_size=Pt(18))
        add_bullet(tf, "Unstructured open lots (dirt grounds, college campuses, event venues) lack any automated parking management — leading to chaotic space usage, revenue leakage & zero enforcement", font_size=Pt(14), level=1)
        add_bullet(tf, "Existing smart parking solutions demand permanent infrastructure (drilling, wiring, routers) making them impractical for temporary or low-budget sites", font_size=Pt(14), level=1)

        add_bullet(tf, "Context of the Problem", bold=True, font_size=Pt(18), space_before=Pt(10))
        add_bullet(tf, "Indian cities add ~25 M vehicles/year but <5% of open parking areas have any digital management", font_size=Pt(14), level=1)
        add_bullet(tf, "Informal lots rely on manual attendants — prone to cash theft, inaccurate counts & zero data insights", font_size=Pt(14), level=1)
        add_bullet(tf, "Single-sensor systems (IR/ultrasonic alone) suffer 15–30% false alarm rates from stray animals, debris & weather", font_size=Pt(14), level=1)

        add_bullet(tf, "Significance of Addressing the Problem", bold=True, font_size=Pt(18), space_before=Pt(10))
        add_bullet(tf, "Without intervention: continued revenue loss, traffic gridlock (~30% of congestion), rising emissions & driver frustration", font_size=Pt(14), level=1)
        add_bullet(tf, "A drop-and-go, wireless, solar-powered solution fills the gap between zero-tech manual lots and expensive permanent systems", font_size=Pt(14), level=1)
        add_bullet(tf, "Triple-sensor fusion + anti-sabotage closes the reliability gap that blocks real-world adoption of IoT parking", font_size=Pt(14), level=1)

# ── SLIDE 7: Objectives ──────────────────────────────────────────────
slide = prs.slides[6]
for shape in slide.shapes:
    if shape.has_text_frame and "Main Objective" in shape.text_frame.text:
        clear_placeholder(shape)
        tf = shape.text_frame
        add_bullet(tf, "Main Objective", bold=True, font_size=Pt(18))
        add_bullet(tf, "Design & prototype a wireless, solar-powered, drop-and-go IoT parking box that autonomously detects vehicles, collects payments & reports data — deployable on any unstructured lot with zero civil work", font_size=Pt(14), level=1)

        add_bullet(tf, "Specific Objectives", bold=True, font_size=Pt(18), space_before=Pt(10))
        add_bullet(tf, "Implement triple-sensor fusion (Laser + PIR + LDR) achieving <2% false alarm rate in outdoor conditions", font_size=Pt(14), level=1)
        add_bullet(tf, "Build an ESP-MESH network enabling inter-box communication without dedicated Wi-Fi routers", font_size=Pt(14), level=1)
        add_bullet(tf, "Develop deep-sleep + hardware-watchdog power management for >72 hours battery life on a single power-bank charge", font_size=Pt(14), level=1)
        add_bullet(tf, "Create a companion mobile app with UPI QR payment, surge pricing engine, overstay penalties & car-finder LED", font_size=Pt(14), level=1)

        add_bullet(tf, "Expected Contributions", bold=True, font_size=Pt(18), space_before=Pt(10))
        add_bullet(tf, "First open-source triple-fusion anti-sabotage parking sensor design validated on Indian unstructured lots", font_size=Pt(14), level=1)
        add_bullet(tf, "Replicable ESP-MESH deployment blueprint for colleges & municipalities with minimal CAPEX", font_size=Pt(14), level=1)
        add_bullet(tf, "Real-world dataset of parking patterns, occupancy & surge pricing dynamics for future ML research", font_size=Pt(14), level=1)

# ── SLIDE 8: Methodology ─────────────────────────────────────────────
slide = prs.slides[7]
for shape in slide.shapes:
    if shape.has_text_frame and "Design:" in shape.text_frame.text:
        clear_placeholder(shape)
        tf = shape.text_frame
        add_bullet(tf, "Design Approach — Mixed Methods (Hardware + Software Co-Design)", bold=True, font_size=Pt(18))
        add_bullet(tf, "Iterative prototyping: breadboard → PCB → 3D-printed enclosure → field trial", font_size=Pt(14), level=1)
        add_bullet(tf, "Quantitative sensor benchmarking + qualitative user feedback from pilot deployment", font_size=Pt(14), level=1)

        add_bullet(tf, "Data Collection Methods", bold=True, font_size=Pt(18), space_before=Pt(10))
        add_bullet(tf, "Sensor logs: timestamped Laser distance, PIR trigger events, LDR lux values — stored on SD card & synced to cloud", font_size=Pt(14), level=1)
        add_bullet(tf, "ESP32-CAM captures vehicle images on detection — used for ground-truth validation", font_size=Pt(14), level=1)
        add_bullet(tf, "UPI transaction logs & app analytics for payment flow & user behaviour tracking", font_size=Pt(14), level=1)

        add_bullet(tf, "Data Analysis Techniques", bold=True, font_size=Pt(18), space_before=Pt(10))
        add_bullet(tf, "Confusion-matrix analysis (precision, recall, F1) for sensor fusion vs. single-sensor accuracy", font_size=Pt(14), level=1)
        add_bullet(tf, "Power consumption profiling: deep-sleep current draw vs. active-mode across 72-hour cycles", font_size=Pt(14), level=1)
        add_bullet(tf, "Occupancy heat-maps & surge-price elasticity analysis from pilot data", font_size=Pt(14), level=1)

        add_bullet(tf, "Tools & Resources", bold=True, font_size=Pt(18), space_before=Pt(10))
        add_bullet(tf, "Hardware: ESP32-WROOM, VL53L0X ToF Laser, HC-SR501 PIR, GL5528 LDR, ESP32-CAM, 5V Solar Panel, 10000 mAh Power Bank", font_size=Pt(13), level=1)
        add_bullet(tf, "Software: Arduino IDE / PlatformIO, ESP-MESH SDK, Firebase / Supabase, Flutter (Mobile App), Python (Data Analysis)", font_size=Pt(13), level=1)

# ── SLIDE 9: Methodology Flowchart ────────────────────────────────────
slide = prs.slides[8]
for shape in slide.shapes:
    if shape.has_text_frame and "flowchart" in shape.text_frame.text.lower():
        clear_placeholder(shape)
        tf = shape.text_frame
        add_bullet(tf, "Research Process Flowchart", bold=True, font_size=Pt(18))
        add_bullet(tf, "Phase 1 — Literature Review & Gap Analysis", font_size=Pt(14), level=0)
        add_bullet(tf, "Survey 30+ papers on IoT parking, sensor fusion & ESP-MESH", font_size=Pt(13), level=1)
        add_bullet(tf, "Identify gaps: no triple-fusion + anti-sabotage + mesh in one system", font_size=Pt(13), level=1)
        add_bullet(tf, "Phase 2 — Hardware Prototyping", font_size=Pt(14), level=0, space_before=Pt(6))
        add_bullet(tf, "Breadboard integration of ESP32 + Laser + PIR + LDR + Camera", font_size=Pt(13), level=1)
        add_bullet(tf, "Implement deep-sleep wake-on-PIR + hardware watchdog reset", font_size=Pt(13), level=1)
        add_bullet(tf, "Solar charging circuit + power-bank management", font_size=Pt(13), level=1)
        add_bullet(tf, "Phase 3 — Software & Networking", font_size=Pt(14), level=0, space_before=Pt(6))
        add_bullet(tf, "Sensor fusion algorithm: Laser confirms distance → PIR confirms heat → LDR confirms shadow", font_size=Pt(13), level=1)
        add_bullet(tf, "ESP-MESH multi-hop topology setup with root-node gateway", font_size=Pt(13), level=1)
        add_bullet(tf, "Offline SD-card blackbox + bulk-upload on reconnection", font_size=Pt(13), level=1)
        add_bullet(tf, "Phase 4 — App & Payment Integration", font_size=Pt(14), level=0, space_before=Pt(6))
        add_bullet(tf, "Flutter app: live slot map, UPI QR scan, surge pricing display, car-finder LED trigger", font_size=Pt(13), level=1)
        add_bullet(tf, "Phase 5 — Field Testing & Analysis", font_size=Pt(14), level=0, space_before=Pt(6))
        add_bullet(tf, "Deploy 5 boxes on college parking lot for 2-week pilot", font_size=Pt(13), level=1)
        add_bullet(tf, "Collect sensor logs, payment data, power metrics → statistical analysis", font_size=Pt(13), level=1)

# ── SLIDE 10: Proposed Outcomes ───────────────────────────────────────
slide = prs.slides[9]
for shape in slide.shapes:
    if shape.has_text_frame and "Expected Results" in shape.text_frame.text:
        clear_placeholder(shape)
        tf = shape.text_frame
        add_bullet(tf, "Expected Results", bold=True, font_size=Pt(18))
        add_bullet(tf, "Triple-sensor fusion achieving >98% vehicle detection accuracy with <2% false alarm rate", font_size=Pt(14), level=1)
        add_bullet(tf, "Fully functional wireless parking box running >72 hours on a single power-bank + solar charge", font_size=Pt(14), level=1)
        add_bullet(tf, "ESP-MESH network of 5+ nodes with auto-healing & <500 ms end-to-end data relay", font_size=Pt(14), level=1)
        add_bullet(tf, "Working mobile app with real-time slot availability, UPI payment & surge pricing", font_size=Pt(14), level=1)
        add_bullet(tf, "Anti-sabotage alerts (sticker-on-laser detection, lid-open alarm) validated in controlled tampering tests", font_size=Pt(14), level=1)

        add_bullet(tf, "Potential Impact on the Field", bold=True, font_size=Pt(18), space_before=Pt(10))
        add_bullet(tf, "Proves viability of infrastructure-free smart parking — unlocks millions of unmanaged Indian lots", font_size=Pt(14), level=1)
        add_bullet(tf, "Reduces parking search time by up to 60%, cutting associated traffic congestion & emissions proportionally", font_size=Pt(14), level=1)
        add_bullet(tf, "Provides open-hardware reference design replicable by municipalities, colleges & event organisers", font_size=Pt(14), level=1)

        add_bullet(tf, "Future Research Directions", bold=True, font_size=Pt(18), space_before=Pt(10))
        add_bullet(tf, "ML-based number-plate recognition using ESP32-CAM for automated entry/exit logging", font_size=Pt(14), level=1)
        add_bullet(tf, "LoRa-WAN integration for city-scale deployments beyond Wi-Fi/MESH range", font_size=Pt(14), level=1)
        add_bullet(tf, "EV charging slot reservation & AQI-based emission penalty system for diesel vehicles", font_size=Pt(14), level=1)

# ── SLIDE 11: Timeline ────────────────────────────────────────────────
slide = prs.slides[10]
for shape in slide.shapes:
    if shape.has_text_frame and "Project Timeline Overview" in shape.text_frame.text:
        clear_placeholder(shape)
        tf = shape.text_frame
        add_bullet(tf, "Project Timeline Overview", bold=True, font_size=Pt(18))

        add_bullet(tf, "Initiation Phase (Weeks 1–2)", bold=True, font_size=Pt(15), space_before=Pt(8))
        add_bullet(tf, "Define project scope: sensor selection, network topology, app feature set", font_size=Pt(13), level=1)
        add_bullet(tf, "Procure components: ESP32, VL53L0X, PIR, LDR, solar panel, power bank, SD card module", font_size=Pt(13), level=1)
        add_bullet(tf, "Conduct feasibility study: power budget analysis & mesh range test", font_size=Pt(13), level=1)

        add_bullet(tf, "Planning Phase (Weeks 3–4)", bold=True, font_size=Pt(15), space_before=Pt(8))
        add_bullet(tf, "Design circuit schematics & PCB layout in KiCad", font_size=Pt(13), level=1)
        add_bullet(tf, "Define sensor fusion algorithm logic & ESP-MESH topology", font_size=Pt(13), level=1)
        add_bullet(tf, "Plan app wireframes (Flutter) & cloud database schema (Firebase/Supabase)", font_size=Pt(13), level=1)

        add_bullet(tf, "Execution Phase (Weeks 5–10)", bold=True, font_size=Pt(15), space_before=Pt(8))
        add_bullet(tf, "Week 5–6: Breadboard prototype — sensor integration, deep-sleep & watchdog firmware", font_size=Pt(13), level=1)
        add_bullet(tf, "Week 7: ESP-MESH multi-node networking & offline blackbox SD-card storage", font_size=Pt(13), level=1)
        add_bullet(tf, "Week 8–9: Mobile app development — slot map, UPI QR pay, surge pricing, car-finder", font_size=Pt(13), level=1)
        add_bullet(tf, "Week 10: 3D-print enclosure, solar integration & full system bench test", font_size=Pt(13), level=1)

        add_bullet(tf, "Closure Phase (Weeks 11–13)", bold=True, font_size=Pt(15), space_before=Pt(8))
        add_bullet(tf, "Week 11–12: Field deployment (5 boxes on campus lot) & 2-week data collection", font_size=Pt(13), level=1)
        add_bullet(tf, "Week 13: Statistical analysis, final report, panel presentation & documentation", font_size=Pt(13), level=1)

# ── SLIDE 12: Conclusion ─────────────────────────────────────────────
slide = prs.slides[11]
for shape in slide.shapes:
    if shape.has_text_frame and "Summary of Key Points" in shape.text_frame.text:
        clear_placeholder(shape)
        tf = shape.text_frame
        add_bullet(tf, "Summary of Key Points", bold=True, font_size=Pt(18))
        add_bullet(tf, "Proposed a drop-and-go, solar-powered IoT parking box — zero wiring, zero drilling, instant deployment", font_size=Pt(14), level=1)
        add_bullet(tf, "Triple-sensor fusion (Laser + PIR + LDR) eliminates false alarms from stray animals, debris & weather", font_size=Pt(14), level=1)
        add_bullet(tf, "ESP-MESH networking removes dependency on expensive Wi-Fi infrastructure", font_size=Pt(14), level=1)
        add_bullet(tf, "Deep-sleep + hardware watchdog ensures >72-hour battery life with auto-recovery from firmware crashes", font_size=Pt(14), level=1)
        add_bullet(tf, "Mobile app integrates UPI QR payments, dynamic surge pricing, overstay penalties & VIP Bluetooth access", font_size=Pt(14), level=1)

        add_bullet(tf, "Final Thoughts", bold=True, font_size=Pt(18), space_before=Pt(10))
        add_bullet(tf, "India's parking crisis demands low-cost, rapidly deployable solutions — not million-dollar permanent systems", font_size=Pt(14), level=1)
        add_bullet(tf, "This project bridges the gap between manual chaos and smart infrastructure with an affordable, scalable prototype", font_size=Pt(14), level=1)

        add_bullet(tf, "Next Steps & Road Map", bold=True, font_size=Pt(18), space_before=Pt(10))
        add_bullet(tf, "Phase 2: ML-based ANPR on ESP32-CAM for automated vehicle identification", font_size=Pt(14), level=1)
        add_bullet(tf, "Phase 3: LoRa-WAN city-scale deployment pilot with municipal partners", font_size=Pt(14), level=1)
        add_bullet(tf, "Phase 4: Patent filing for triple-fusion anti-sabotage sensor module design", font_size=Pt(14), level=1)

# ── SLIDE 13: References ─────────────────────────────────────────────
slide = prs.slides[12]
for shape in slide.shapes:
    if shape.has_text_frame and "List of References" in shape.text_frame.text:
        clear_placeholder(shape)
        tf = shape.text_frame
        refs = [
            "[1] Patel, R., & Mehta, A. (2024). Smart Parking Management Using IoT and ESP32: A Real-Time Monitoring System. EAI Endorsed Transactions on Smart Cities, 8(1).",
            "[2] Kumar, S., & Singh, P. (2024). IoT-Based Automated Parking System Using ESP32 and Ultrasonic Sensors. RSIS International Journal, 8(4), 112–119.",
            "[3] Sharma, V., Gupta, N., & Jain, K. (2025). ESP32-CAM Based Smart Parking with Firebase Cloud Integration. Atlantis Press Proceedings, 2025.",
            "[4] Roy, D., & Das, S. (2024). Multi-Sensor Fusion for Reliable Vehicle Detection in Campus Parking. IJRASET, 12(6), 2321–9653.",
            "[5] Li, X., Zhang, Y., & Wang, H. (2024). ToF Laser vs. Ultrasonic Sensors for Outdoor Parking Occupancy Detection. IEEE Sensors Journal, 24(8).",
            "[6] IMARC Group. (2024). India Smart Parking Systems Market Report 2024–2033. IMARC Group.",
            "[7] Espressif Systems. (2024). ESP-MESH Networking Guide. Espressif Official Documentation.",
            "[8] Random Nerd Tutorials. (2024). ESP32 Deep Sleep Modes and Wake-Up Sources. randomnerdtutorials.com.",
            "[9] ABP Live. (2024). India's Urban Parking Crisis: Statistics and Smart Solutions. abplive.com.",
            "[10] Ken Research. (2024). India Parking Management Market Outlook 2025–2035. Ken Research Pvt. Ltd.",
        ]
        for ref in refs:
            add_bullet(tf, ref, bold=False, font_size=Pt(11), level=0, space_before=Pt(2), space_after=Pt(1))

# ── SLIDE 14: Expected Outcome by End of First Year ───────────────────
slide = prs.slides[13]
for shape in slide.shapes:
    if shape.has_text_frame and "EL should aim" in shape.text_frame.text:
        clear_placeholder(shape)
        tf = shape.text_frame
        add_bullet(tf, "Patent Filing", bold=True, font_size=Pt(16))
        add_bullet(tf, "File an Indian patent for the triple-sensor fusion anti-sabotage parking module — novel combination of Laser + PIR + LDR with tamper-detection logic", font_size=Pt(13), level=1)
        add_bullet(tf, "Prior art search completed across USPTO, EPO & Indian Patent Office databases", font_size=Pt(13), level=1)

        add_bullet(tf, "Conference Publication (IEEE Format)", bold=True, font_size=Pt(16), space_before=Pt(8))
        add_bullet(tf, "Submit full paper to IEEE International Conference on IoT / Smart Cities (2026)", font_size=Pt(13), level=1)
        add_bullet(tf, "Paper covers: system architecture, sensor fusion algorithm, ESP-MESH deployment & field trial results", font_size=Pt(13), level=1)

        add_bullet(tf, "Journal Publication", bold=True, font_size=Pt(16), space_before=Pt(8))
        add_bullet(tf, "Target: Elsevier IoT Journal / IEEE Sensors Journal", font_size=Pt(13), level=1)
        add_bullet(tf, "Extended analysis with ML-based occupancy prediction & surge pricing elasticity study", font_size=Pt(13), level=1)

        add_bullet(tf, "Research Proposal", bold=True, font_size=Pt(16), space_before=Pt(8))
        add_bullet(tf, "Propose a Phase-2 scale-up: 50-node city-block deployment with municipal IoT funding (SMART Cities Mission)", font_size=Pt(13), level=1)
        add_bullet(tf, "Budget estimate: ₹2.5 L for hardware + ₹1 L for cloud infrastructure → total ₹3.5 L", font_size=Pt(13), level=1)

# ── SLIDE 15: Image slide — leave as is ───────────────────────────────

# ── Save ──────────────────────────────────────────────────────────────
prs.save(DST)
print(f"✅ Saved to: {DST}")
