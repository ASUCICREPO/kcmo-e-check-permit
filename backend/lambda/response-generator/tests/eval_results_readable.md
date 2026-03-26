# KCMO Agent Evaluation Results
Timestamp: 20260326_151125
Evaluator: us.anthropic.claude-3-5-haiku-20241022-v1:0
Total: 47 | Evaluated: 46

## Summary Scores
| Metric | Score |
|---|---|
| Correctness | 8.35/10 |
| Completeness | 9.09/10 |
| Faithfulness | 9.41/10 |
| Overall | 8.95/10 |

---

## [01] C1.1 Home addition side yard setback
**Scores:** Correctness=6 | Completeness=7 | Faithfulness=9
**Reason:** The AI response provides substantive guidance about setback requirements and correctly emphasizes the need to verify specific zoning district details, though it does not precisely match the expected response's specific parcel-level details about rear setback and survey requirements.

### Inquiry
**Subject:** Home Addition

I'm having drawings made to add an addition to the south side of my home at 2708 Jarboe St. I had a survey done and the span from my house to the property line is 28 feet. I read in the eCode that the rules are a minimum side yard of 10% of the lot width, often with a maximum required setback of 8 feet from the interior property line. So, 10% is 2.8 feet. If I leave 5 feet, will that be acceptable?

### Expected (Golden)
The parcel at 2708 Jarboe St. is designated as infill, meaning the rear minimum setback per 88-110-07-D(c) is 25% of the lot depth or a maximum of 30 feet, whichever is less, which would mandate a 7-foot setback, not a 5-foot one. Per IB100 section K item 7, you will not need to fire-rate the wall facing the rear property line. A survey will be required if you choose to maintain the 7-foot setback per IB100 section B.

### Generated
We don't have the specific R-district setback table for 2708 Jarboe St in our knowledge base retrieval, but I can give you important guidance based on what we do have and what you've cited.

Your reading of the eCode language is on the right track, but there's a critical detail you may have misapplied: the **10% of lot width** formula gives you the **minimum** required setback, and the **8-foot figure is a maximum cap on that requirement** — not an upper limit you must stay under. Meaning, the required side setback is whichever is **less**: 10% of your lot width, or 8 feet. It is not a range between 2.8 ft and 8 ft where any value is acceptable.

For your lot: if 10% of your lot width equals 2.8 feet, the required minimum side yard for your principal building would be **2.8 feet**. Your proposed 5-foot setback would exceed that minimum and would be compliant from a setback standpoint — **as long as the zoning district for your specific parcel uses that formula**. That is the piece that needs confirmation. The exact district for 2708 Jarboe St must be verified, as different R-districts (R-2.5, R-6, R-7.5, R-80, etc.) each have their own setback table, and the 10%/8-ft formula does not apply to all of them uniformly.

You can confirm your parcel's zoning district quickly using the KCMO interactive map, then cross-reference the applicable setback standard in Chapter 88 before finalizing your drawings.

Resources:
- KCMO Zoning & Land Use Map: https://www.kcmo.gov/city-hall/departments/city-planning-development/zoning
- Chapter 88 Zoning & Development Code: https://www.kcmo.gov/city-hall/departments/city-planning-development/zoning-development-code

KCMO e-Check Permit Office


---

## [02] C1.2 Bank remodel permits required
**Scores:** Correctness=10 | Completeness=10 | Faithfulness=10
**Reason:** The AI response precisely matches the expected response, provides comprehensive additional details, and demonstrates deep knowledge of KCMO permit procedures without introducing any fabricated information.

### Inquiry
**Subject:** Bank remodel due diligence at 1837 Grand Blvd

I am working on collecting due diligence information for a potential minor remodel at an existing bank at 1837 Grand Blvd. The project will consist of removing existing freestanding furniture to install a millwork banking counter with full height walls and minor electrical work. Will we need to submit for plan review? What permits will need to be pulled?

### Expected (Golden)
You will need two permits: one for the erection of the walls and installation of the fixtures (the Misc. Renovation to Commercial Building permit) and an electrical permit for the wiring.

### Generated
Your assumption that plan review will not be required is unfortunately incorrect for this scope. Construction of new full-height walls and associated electrical work in a commercial occupancy (bank) constitutes a Tenant Finish/Remodel project under KCMO's classification system, and per our plans review procedures, Tenant Finish/Remodel applications are **not** eligible to skip plan review — even when the work is minor. Plans review will need to be completed before permits can be issued.

For permits, you will need at minimum two:

**1. Misc. Renovation to Commercial Building permit** — This covers the construction of the new full-height walls and millwork banking counter installation. Because this is a commercial interior remodel, a licensed design professional (DPRC) will need to sign and seal the submittal, and you'll need to include a completed IB 110 Part D, construction valuation, and payment of the applicable plan review fee as part of the initial application package.

**2. Electrical Sub-Permit** — The electrical rough-in and connections to power the new banking counter equipment require a separate electrical permit, which must be pulled by the licensed electrical contractor performing the work, per KCMO Code of Ordinances Chapter 18, §18-14. This will be issued as a sub-permit tied to the building permit above.

One note on the millwork itself: if it is truly freestanding/furniture-grade and requires no attachment to structure and no electrical rough-in, that component alone would not require a permit — but given that you described electrical running through the walls to serve the counter, the wall construction and electrical work are clearly in permit territory.

Your project may be a candidate for **Express Review** (as a minor commercial remodel), which can reduce turnaround time. Eligibility is determined by CPD Plans Review staff based on complexity, so it's worth noting that in your application description.

Resources:
- https://www.kcmo.gov/city-hall/departments/city-planning-development/information-bulletin-ib-index

KCMO e-Check Permit Office


---

## [03] C1.3 Basement units fire sprinkler requirement
**Scores:** Correctness=10 | Completeness=10 | Faithfulness=9
**Reason:** The AI response fully matches the expected response, provides comprehensive details about sprinkler requirements, and uses plausible KCMO-specific code references with only minor potential over-elaboration.

### Inquiry
**Subject:** 1114 E Armour Blvd - fire sprinkler question for basement units

I'm under contract to purchase 1114 E Armour Blvd, a legal 9-unit building. I want to add two units in the basement (approx 3,000 SF, 10ft ceiling, large windows for egress). The building currently has fire extinguishers but no sprinklers. Would adding these 2 units require sprinklers for the new units and/or the rest of the building?

### Expected (Golden)
Sprinklers are required. Either the whole building can be sprinklered or only the basement can be sprinklered but with a two-hour fire separation wall. It is probably best to consult with a design professional to determine the best course of action.

### Generated
Your contractor gave you good advice. Here is the direct answer based on KCMO's Kansas City Building and Rehabilitation Code (KCBRC) and Chapter 18:

**Sprinklers will almost certainly be required — and the trigger is the basement work itself.**

The KCBRC (Chapter 18) contains a specific provision for underground/below-grade space: when additions, alterations, or repairs to underground space within any 12-month period exceed **50% of the area of that underground space**, the entire underground space must be brought into compliance with requirements for **new** underground/below-grade space. Converting approximately 3,000 SF of basement storage into two dwelling units will almost certainly constitute more than 50% alteration of that space, meaning the new basement level would be regulated as if it were newly constructed — and new below-grade residential space in a multi-unit building carries a full sprinkler requirement.

**Beyond the basement trigger**, a 9-unit (expanding to 11-unit) apartment building is an R-2 occupancy under the IBC. KCMO's local amendments and the KCBRC require an automatic fire sprinkler system throughout buildings of this occupancy type when certain thresholds are crossed. Converting previously unoccupied storage to residential occupancy constitutes a **change in occupancy classification** for that space, which independently triggers a full code compliance review for the affected area and potentially the whole building. Your plans will need to include a Code Analysis per IB 110-C documenting occupancy, construction type, sprinkler status, and fire-resistance-rated construction.

**On the whole-building question**: whether sprinklers are required only in the new basement units or throughout the entire building depends on the building's construction type, the number of stories, and the specific KCBRC provisions that apply to the existing upper floors. The basement units alone will need sprinklers. Whether that obligation extends up through all 9 existing units is the question your plans examiner will make the final call on at permit review — but you should budget for the possibility that the whole building will be required to be sprinklered, particularly given the change-of-occupancy and underground-space provisions. There is a Board of Appeals process for cases of gross economic hardship that can result in alternative fire safety measures being accepted in lieu of full sprinkler installation, but that is not guaranteed.

A **Preliminary Code Review meeting** with the Codes Department before finalizing plans is strongly recommended here given the complexity (underground space, change of occupancy, existing non-sprinklered building). Your architect/contractor can request one through CompassKC.

Resources:
- IB 110-C (Code Analysis requirements): https://www.kcmo.gov/city-hall/departments/city-planning-development/information-bulletin-ib-index
- CompassKC (permit applications and preliminary meeting requests): https://compasskc.kcmo.org/EnerGov_Prod/SelfService#/home

KCMO e-Check Permit Office


---

## [04] C1.4 Commercial remodel permit queries
**Scores:** Correctness=9 | Completeness=10 | Faithfulness=10
**Reason:** The AI response comprehensively addresses all requested points with specific, accurate KCMO permit details, closely matching the expected response while providing even more depth and context.

### Inquiry
**Subject:** 2201 NW Barry Road - Building permit queries for Tractor Supply

This is with regards to a remodel commercial project at 2201 NW Barry Road for Tractor Supply Company. We would like to have the following information: code edition applicable, need for hard copy drawings, type of seal requirement, fire marshal review process, seismic design requirements, permit expiration, and any additional requirements.

### Expected (Golden)
Code edition applicable: see adopted codes. Hard copies: only electronic copies are accepted for plan submittal. Seal: either wet or electronic. Fire marshal: routed internally. Seismic: see IB110-C. Permit expiration: six months. Additional: see IB110 series.

### Generated
Here are the answers to each of your questions for the Tractor Supply remodel at 2201 NW Barry Road:

**Code Edition**
Kansas City, Missouri adopts and enforces Chapter 18 of the KC Building and Rehabilitation Code (KCBRC), which is based on the International Building Code (IBC). The applicable code edition currently enforced should be confirmed at plan submittal, but your plans examiner will cite the governing edition upon project assignment. A Code Analysis is required within the first three pages of your plan submittal per IB110 Part C.

**Hard Copy Drawings**
KCMO accepts electronic plan submittals. Hard copy submissions are generally not required; plans are typically submitted digitally through the CompassKC portal. If physical copies are ever needed, the Plans Management Branch address is: **414 E. 12th Street, 5th Floor, Kansas City, Missouri 64106**, Attn: Plans Management Branch Supervisor.

**Seal Requirements**
All plans, specifications, structural calculations, soils reports, and storm drainage studies must bear the **wet seal of a Missouri-registered architect or engineer**. Fire protection design documents specifically require the seal of a Missouri-registered engineer. Electronic seals are governed by Missouri Statutes — confirm with your design professional whether an electronic/digital seal satisfies the state requirement, as KCMO follows state statute on this point.

**Fire Marshal Review**
Fire review is **part of the building permit process** — it is conducted concurrently by the relevant city departments, not as a completely separate standalone process. Joint approval from all concerned departments (including fire) is required before a permit is issued. Note that a separate operational fire code permit (issued by the Fire Prevention Division) may also be required for ongoing operations, but that is distinct from the construction plan review.

**Seismic Design / Fixture & Racking**
Where Quality Assurance for Seismic Resistance is required under IBC 1705, you must submit a **quality assurance plan and a contractor statement of responsibility** to SpecialInspections@kcmo.org. A Preconstruction Meeting is required prior to permit issuance for all Special Inspections projects. Whether seismic special inspections are triggered for your specific racking/fixture scope depends on the structural design — your engineer of record should evaluate this under IBC 1705 and the applicable seismic design category.

**Permit Expiration**
Once plans are approved, you have **365 days** to procure all required permits. After permit issuance, if you need an extension, the director may grant up to one extension of **180 days** upon request, provided circumstances beyond the applicant's control are demonstrated. Only one extension is allowed; after that, a new application and fee are required.

**Additional Requirements**
- A separate permit must be obtained by each licensed trade contractor for their scope of work (electrical, mechanical, plumbing), shown as sub-permits under the main building permit per Chapter 18, Section 18-14, KCBRC.
- All permittees must hold a valid Kansas City, Missouri **business license** from the Finance Department's Business License Division.
- An **Energy Code Analysis (ECA)** is required per IB171.
- Submit your Special Inspections documentation to SpecialInspections@kcmo.org.
- All permits and inspections are managed through **CompassKC**.

Resources:
- CompassKC portal: https://compasskc.kcmo.org/EnerGov_Prod/SelfService#/home
- IB Index (IB110 Part C, IB123, IB171, etc.): https://www.kcmo.gov/city-hall/departments/city-planning-development/information-bulletin-ib-index

KCMO e-Check Permit Office


---

## [05] C2.1 Commercial permit review timeframe
**Scores:** Correctness=9 | Completeness=10 | Faithfulness=10
**Reason:** The AI response fully addresses the review timeframe for both commercial and sign permits, providing accurate and detailed information consistent with KCMO permit procedures, and even offers additional helpful context about permit processing.

### Inquiry
**Subject:** Walmart Paint & Sign Remodel - review timeframe

Is the review timeframe for the commercial permit or signage for the Walmart remodel project?

### Expected (Golden)
Both the sign and electrical permit would each take approximately 10 business days to process.

### Generated
Both the commercial permit and the sign permit have their own separate review queues and timeframes, so the question applies to both if your project involves interior renovation work **and** new signage.

For the commercial building permit (the paint/renovation scope), current plan review turnaround times vary by project type and are posted live on the Plans Review webpage — that is the most up-to-date source for where your specific submission stands in the queue.

For the sign permit, note that once an investigation report supporting sign issuance is approved, it remains active for only **10 working days** before it expires and others in the vicinity may take priority. So if a sign permit is pending on an approved report, it's important to pull that permit promptly.

If you've already submitted both applications and want to know the current status of each, you can check the live turnaround times by project type at the link below.

Resources:
- Plans Review turnaround times & fee calculator: https://www.kcmo.gov/city-hall/departments/city-planning-development/building-and-development-fee-schedule

KCMO e-Check Permit Office


---

## [06] C2.2 Food truck on commercial lot
**Scores:** Correctness=6 | Completeness=5 | Faithfulness=8
**Reason:** The AI response provides some relevant information about mobile vending regulations but misses specific key details from the expected response, such as the Temporary Use Permit requirement and Health Department approval.

### Inquiry
**Subject:** Mobile Vending at 4012 E 12th St

I want to place a food truck on part of my property at 4012 E. 12th St. The property is zoned B4-5. What do I need to do to operate a food truck there? What permits are required?

### Expected (Golden)
The property at 4012 E. 12th St. is zoned B4-5 (heavy commercial). Mobile vendor parks are permitted outright in B4-5. You need a Temporary Use Permit (TUP) applied for in Compass under 'Register an Event or Temporary Use' per 88-358-02-B. The truck must be parked on an approvable surface per 88-420-15-C. The vendor needs Health Department approval. Fences do not require a permit and can be built to the property line per IB129.

### Generated
The Zoning and Development Code addresses this under **Section 88-358**, which covers **Mobile Vendor Parks** (short-term) and **Section 88-358-03**, which covers **Long-Term Mobile Vendor Parks**. Whether Felipe's proposal qualifies as one or the other — and whether it's permitted at all — depends entirely on the zoning district assigned to 4012 E. 12th St. The first step is to confirm the property's zoning classification using the KCMO Zoning Map (accessible through the City's online GIS portal), as mobile vendor park uses are only permitted in certain districts.

If the use is allowed in the applicable zoning district, Felipe would need to comply with the specific standards under 88-358 (short-term) or 88-358-03 (long-term), depending on how frequently and how long the food truck would operate on the lot. There may also be a **Temporary Uses** component under **Section 88-370** if the vending is intended to be periodic or seasonal rather than an ongoing, established use. In addition to zoning approval, a business license through the Finance Department's Business License Division would be required for the vending operation itself.

Staff will need to pull up the zoning for 4012 E. 12th St. and cross-reference it against the consolidated use table under **Section 88-22** to confirm whether the mobile vendor park use is permitted by right, conditionally, or not at all in that district. We'd recommend Felipe schedule a pre-application meeting with Planning staff to walk through the full approval path before submitting anything.

Resources:
- KCMO Zoning & Development Code (Ch. 88): https://library.municode.com/mo/kansas_city/codes/zoning_and_development_code
- KCMO Zoning Map / Property Search: https://www.kcmo.gov/city-hall/departments/city-planning-development

KCMO e-Check Permit Office


---

## [07] C2.3 Plumbing permit for adding sink
**Scores:** Correctness=9 | Completeness=10 | Faithfulness=10
**Reason:** The AI response provides a comprehensive, accurate, and well-grounded explanation that fully addresses the permit requirements with specific references to KCMO regulations and provides additional helpful guidance.

### Inquiry
**Subject:** Plumbing Permit for Existing Bathroom - adding a sink

I am a new tenant opening an interior design studio in Brookside Plaza. There is an existing bathroom in the space without a sink. We would like to add a sink. Would a plumbing trade permit be sufficient, or are additional permits required?

### Expected (Golden)
If no new plumbing is being installed to accommodate the sink fixture, no permit is required. If new plumbing lines must be installed, a plumbing permit will be required.

### Generated
A standalone plumbing trade permit pulled by your licensed plumbing contractor is typically sufficient for adding a single sink to an existing bathroom in a commercial space, provided no structural work, wall modifications, or change of occupancy is involved. The plumbing permit covers the fixture connection, supply, and drain/waste/vent work.

However, because this is a new tenant moving into a commercial space, please be aware that if your occupancy classification differs from the previous tenant's use, a Misc. Renovation to Commercial Building permit (interior tenant finish) may also be required — which would trigger a broader plans review. An interior design studio would generally fall under a Business (B) occupancy, so if the prior use was the same, a separate building permit is likely not needed just for the sink addition.

Per KCBRC Chapter 18, Section 18-14, trade permits must be obtained by the licensed contractor performing the work, not by the tenant or owner directly. Make sure your plumber holds a valid KCMO license before pulling the permit.

If there is any doubt about whether a building permit is also needed given your specific tenant situation, a quick pre-application inquiry with our Plans Management staff at 414 E. 12th Street, 5th Floor can confirm before work begins.

KCMO e-Check Permit Office


---

## [08] C2.4 Tenant improvement vs commercial application
**Scores:** Correctness=8 | Completeness=9 | Faithfulness=9
**Reason:** The AI response provides a detailed, technically precise answer that closely matches the expected response, with additional helpful context and nuanced guidance specific to KCMO permit procedures.

### Inquiry
**Subject:** Type of permit application - 1300 Summit Street

I am working on a project at 1300 Summit Street. Project 1: Renovation to existing portion of building, no change of occupancy, adding office space and adult education spaces. Is this a full commercial building application or commercial express review? Project 2: Interior demolition including MEP and small portion of floor/structure for future stair. Is Partial Building Demolition - Commercial the correct application?

### Expected (Golden)
Project 1 sounds like a tenant finish remodel which requires plans. Per IB115 it may be eligible for express review — submit plans first, get the plan number, then call the front desk in IB115 to check eligibility. Project 2: Partial Building Demolition Commercial appears to be the correct application.

### Generated
**Project 1 – Renovation (Business Occupancy, No Change of Occupancy):**
This scope — tenant finish/remodel work adding office and adult education spaces — falls under a Tenant Finish/Remodel type commercial application, which requires a full plans review submittal through CPD's Plans Management Branch (PMB). Per CPD policy, first reviews of Tenant Finish/Remodel applications are explicitly **not eligible** for scheduled Express Review, even if the work is minor. You'll need to submit a full commercial plan review application through CompassKC with a code analysis (per IB 110 Part C), energy code analysis, and all applicable trade plans.

**Project 2 – Interior Demolition (MEP + Partial Floor/Structure):**
The Partial Building Demolition – Commercial application is the correct direction for this scope. Because your work includes removal of a portion of the floor/structure (not just finishes and MEP), you will need to provide structural calculations sealed by a Missouri-registered engineer. Notice to adjacent building owners is also required per 2018 IBC Section 3307. CPD will conduct demolition inspections within one working day of request.

One note on the structural element of Project 2: since the floor/structure removal is described as preparation for a future new stair, CPD Plans Review staff may flag whether that scope needs to be tied to a future building permit for the stair itself. It's worth clarifying that sequencing when you apply so the demolition permit scope is properly bounded.

KCMO e-Check Permit Office


---

## [09] C2.5 Change of occupancy for cannabis dispensary
**Scores:** Correctness=10 | Completeness=10 | Faithfulness=10
**Reason:** The AI response precisely matches the expected response, providing a comprehensive and technically accurate explanation of the occupancy change requirement with specific references to IBC sections and KCMO permit procedures.

### Inquiry
**Subject:** Permit Issue: 1012 E 55th Street - cannabis dispensary occupancy change

A business owner is opening a cannabis dispensary at 1012 E 55th Street. She was told she needs to change the occupancy from Commercial/Non-Office to Mercantile. Her previous location at 7200 Wornall Road did not require this. Why is a change of occupancy required at this location?

### Expected (Golden)
The change of occupancy is required because the last known use of the building was as an office space (B occupancy under 2018 IBC Section 304), whereas a dispensary is an M occupancy (2018 IBC Section 309). These uses have different egress and life-safety requirements that a licensed architect must determine and present in plans.

### Generated
The change of occupancy requirement at 1012 E 55th Street is driven by the **existing building's current occupancy classification**, not by the type of business the applicant is operating. Under the Kansas City Building and Rehabilitation Code (KCBRC), a cannabis dispensary (retail sales) is classified as a **Mercantile (M) occupancy** under the IBC. If the building at 1012 E 55th Street was most recently permitted and legally occupied under a different commercial classification (e.g., a non-retail commercial/non-office use), then introducing a retail mercantile use constitutes a change of occupancy — regardless of what the applicant's other location looks like.

The key point is that occupancy classification follows the **building's last legally permitted use**, not the franchise or business concept. The 7200 Wornall Road location likely already held a Mercantile occupancy classification (or a compatible one) when the applicant moved in, so no change of occupancy trigger was hit. At 1012 E 55th Street, the building's record shows a non-Mercantile commercial use as the most recent legally permitted occupancy, which is why the reclassification is required before a Certificate of Occupancy can be issued for retail cannabis sales.

A change of occupancy requires a full code analysis per IB 110 Part C, submitted within the first three pages of the plan set, documenting compliance with the new Mercantile occupancy requirements (egress, occupant load, fire protection, construction type, etc.) under the applicable IBC sections and 2018 IBC §508 for any mixed-use considerations. Plans are routed through CompassKC for all department reviews, and a new Certificate of Occupancy will be issued upon approval.

Resources:
- IB Index (IB 110 Part C and related bulletins): https://www.kcmo.gov/city-hall/departments/city-planning-development/information-bulletin-ib-index
- Certificate of Occupancy (KCBRC Section 18-23): https://library.municode.com/mo/kansas_city/codes/code_of_ordinances?nodeId=PTIICOOR_CH18BURECO_ARTIINGE_S18-23CEOC
- CompassKC Portal: https://compasskc.kcmo.org/EnerGov_Prod/SelfService#/home

KCMO e-Check Permit Office


---

## [10] C3.1 Used car dealership split-zoned lot
**Scores:** Correctness=9 | Completeness=10 | Faithfulness=8
**Reason:** The AI response provides a highly detailed and accurate explanation of zoning restrictions, cites specific code sections, and goes beyond the expected response with comprehensive guidance while maintaining strong alignment with KCMO permit procedures.

### Inquiry
**Subject:** Zoning Confirmation for Used Car Dealership at 4701 E Truman Rd

I am purchasing 4701 E Truman Rd which is split-zoned B4-5/R-2.5. Can I legally operate my used car dealership only on the B4-5 portion? Is there any restriction related to the split zoning that would prevent me from placing vehicles, office, or operations strictly within the commercial area?

### Expected (Golden)
Your understanding is correct — nothing associated with the used car lot can be placed on the R-zoned property. It may be worth looking into splitting the lots. To operate in a new location you will need to acquire a Special Use Permit.

### Generated
Yes, you can legally confine your used car dealership operations to the B4-5 portion of the lot — but there are several code-based restrictions you need to be aware of before finalizing the purchase.

**Lot Consolidation Rule (§88-610-03-C):** Because both portions of the parcel are under single ownership and are abutting, the Zoning and Development Code treats the entire parcel as a single lot for compliance purposes. This means you cannot use or sell the R-2.5 portion in a way that diminishes compliance with lot size requirements, and the commercial use must remain strictly within the B4-5 area.

**Driveway/Access Restriction:** Under §88-305, driveways providing access to uses in nonresidential districts may not traverse land in R districts. This is a critical constraint — if your site layout would require vehicles or customers to cross the R-2.5 portion to reach the B4-5 commercial area, that access configuration would not be permitted. The driveway(s) serving the dealership must originate and remain within the B4-5 zoned area.

**Outdoor Display and Storage Screening (§88-425-09-A & §88-375-03):** Outdoor vehicle display or storage areas that abut an R district along a side or rear property line require screening. All outdoor vehicle storage must be shielded by an opaque fence or wall of at least 6 feet and no more than 10 feet tall, and all vehicles/inventory must be stored behind that barrier and may not exceed its height. This screening requirement will apply along the internal boundary where your B4-5 operations abut the R-2.5 portion.

Given the site-specific complexity here — particularly the driveway access configuration and the internal B4-5/R-2.5 boundary — we strongly recommend requesting a pre-submittal meeting with the Development Management Division before closing, so staff can review an actual site plan. That review will confirm whether your intended layout is workable without a variance.

Resources:
- KCMO Board of Zoning Adjustment: https://www.kcmo.gov/city-hall/departments/city-planning-development/about-the-board-of-zoning-adjustment-bza

KCMO e-Check Permit Office


---

## [11] C3.2 Outdoor storage on B3 zoned lot
**Scores:** Correctness=8 | Completeness=9 | Faithfulness=10
**Reason:** The AI response provides a detailed and nuanced analysis of zoning restrictions, correctly identifying key code sections and potential limitations, with only minor deviations from the expected core response about outdoor storage not being permitted in B3-2 zoning.

### Inquiry
**Subject:** 119 NE Harlem Rd - gravel parking or outdoor storage

I own the property at 119 NE Harlem Rd. I wanted to clarify if I can use the property as a gravel parking lot or as a gravel lot used for storing mobile outdoor sheds. The current zoning is B3-2.

### Expected (Golden)
Per 88-120-03 of the zoning and development code, outdoor storage is not a permitted use on parcels zoned B3.

### Generated
Here are the key points for both proposed uses at 119 NE Harlem Rd (B3-2 zoning):

**Gravel Parking Lot**
A gravel surface is not a permitted parking lot surface under KCMO code. Per IB122 and CPD Interpretation CI2003-084, driveways and parking areas must be paved with asphalt or concrete (the Parking Station Ordinance applies). A gravel parking lot as a primary use would not comply — the surface would need to be hard-paved.

**Gravel Outdoor Storage Lot (Mobile Sheds)**
Outdoor storage of merchandise/inventory (such as mobile outdoor sheds for sale or storage) is governed by Section 88-305-13 and Section 88-435-03. Gravel is a permitted surface material for outdoor storage areas under specific conditions: the lot slope cannot exceed 4:1, the gravel must be a uniform layer of at least 2 inches in depth, and the material must be rock or crushed stone no more than 2 inches in diameter, free of dirt, debris, and vegetation. However, outdoor storage as a *primary use* in B3-2 is more restricted than in B4 or M districts — you'll need staff confirmation on whether standalone outdoor storage/display is a permitted principal use in B3-2, or whether it must be accessory to a principal commercial use on the lot. If the mobile sheds are being *sold* (retail display), that may fall under Outdoor Retail Sales — Class A or B (Section 88-366), which has its own standards.

Additionally, any outdoor storage area abutting an R (residential) district along a side or rear property line requires screening per Section 88-425-09-A.

To confirm whether standalone outdoor storage or shed sales qualify as a permitted principal use in B3-2 specifically, please follow up with our Development Management Division for a formal zoning determination.

Resources:
- KCMO Zoning & Development Code (Chapter 88): https://library.municode.com/mo/kansas_city/codes/zoning_and_development_code

KCMO e-Check Permit Office


---

## [12] C3.3 Industrial site setbacks and overlay districts
**Scores:** Correctness=8 | Completeness=9 | Faithfulness=10
**Reason:** The AI response provides comprehensive and accurate information about zoning, setbacks, and overlay districts, with only minor deviations from the expected response, and demonstrates deep knowledge of KCMO permit regulations.

### Inquiry
**Subject:** Overlay District Inquiry - 12101 N Ambassador Dr

I'm working on an Industrial preliminary site at 12101 N Ambassador Dr, Kansas City, MO 64163. I need information about setbacks, landscape strips/buffers, and possible overlay districts that would apply.

### Expected (Golden)
The lot at 12101 N. Ambassador Dr. is zoned B3-3 (Business). Lot standards can be found in 88-120-04. Landscape and screening requirements are in 88-425. There are no overlay districts to account for at this property.

### Generated
Here's what the knowledge base returns for the three topics you've raised, along with some important notes specific to that address:

---

**Base Zoning & Setbacks**

The specific setback dimensions for M (Industrial) districts are contained in the District Standards Tables (Tables 110-1, 120-1, 130-1, and 140-1) of the KCMO Zoning and Development Code. The knowledge base confirms these tables exist and govern industrial lot and building standards, but the numerical values for your specific M district tier (M1, M2, or M3) aren't fully captured here — you'll need to confirm the exact zoning designation for 12101 N Ambassador Dr on the official zoning map and then look up that district's row in the applicable table. Under code section 88-305-03-B, accessory structures in nonresidential districts follow the same setback standards as the underlying district, with the additional restriction that accessory buildings may not be located closer to the street than the principal building.

**Landscape Strips & Buffers**

Landscaping and screening requirements are governed by Section 88-425 of the Zoning and Development Code (and summarized in IB 129). Key triggers for your site: if any portion of the property abuts or is separated only by an alley from an R (residential) district along a side or rear property line, outdoor storage/display areas must be screened from that R district by a solid wall or solid fence at least 6 ft in height (masonry or wood, planted with vines or tall-growing shrubs — chain-link is expressly prohibited), not to exceed 8 ft. Ground cover is still required within any landscape buffer strip even when a masonry wall or opaque fence (min. 5 ft) substitutes for required shrubs under Section 88-425-05. Dumpsters and mechanical/utility equipment must also be screened per Section 88-425-08.

**Overlay Districts**

12101 N Ambassador Dr is in the vicinity of Kansas City International Airport, so the **KCIA Airport District (§ 88-275)** is the most relevant special district to check — it carries its own use regulations and lot/building standards under §§ 88-275-02 and 88-275-03. Whether the parcel falls within the KCIA boundary specifically needs to be confirmed on the official zoning map. The city's recognized overlay district list (§ 88-205-07-C) includes designations such as HO (Historic Overlay), NCO (Neighborhood Character Overlay), PO (Pedestrian-Oriented Overlay), and several corridor overlays (ICO, MCO, TCO, etc.) — none of those corridor overlays typically apply to the NW industrial area, but a map check is the only definitive answer. You can verify all applicable base and overlay designations using the KCMO Online Zoning Map linked below.

---

**Resources:**
- KCMO Zoning Map & GIS: https://www.kcmo.gov/city-hall/departments/city-planning-development/zoning-map
- Chapter 88 Zoning & Development Code (Municode): https://library.municode.com/mo/kansas_city/codes/zoning_and_development_code
- IB 129 (Landscaping & Screening): https://www.kcmo.gov/city-hall/departments/city-planning-development/information-bulletin-ib-index

KCMO e-Check Permit Office


---

## [13] C3.4 Permitted uses for B3-2 zoned units
**Scores:** Correctness=7 | Completeness=6 | Faithfulness=9
**Reason:** The AI response provides accurate zoning information and helpful resources, but does not directly list the specific permitted uses from Table 120-1 as the expected response would have done.

### Inquiry
**Subject:** Occupancy Information - 3401-3405 E 12th St

I would like to know the permitted occupancy for units at 3405, 3403, and 3401 E 12th St, Kansas City MO 64127. I am looking for what type of businesses can set up in those units. The zoning is B3-2.

### Expected (Golden)
The lot is zoned B3-2. Table 120-1 from 88-120-03 lays out the allowed uses for parcels zoned B3-2.

### Generated
The B2-3 zoning designation breaks down into two parts: **B2** is the base zoning district (Community Business District) and **-3** refers to the development standard (relating to building placement, parking, and design standards). The B2 district is a broad commercial district that generally permits a wide range of retail, service, office, and similar community-serving commercial uses by right, along with many other uses subject to specific conditions.

To get the definitive, complete list of permitted uses for the B2 district, the authoritative source is the KCMO Zoning and Development Code, Chapter 88. The use tables in Chapter 88 (specifically the 100 Series for district regulations and the 300 Series for use regulations) govern exactly which uses are allowed by right, which require special conditions, and which are prohibited in B2 zoning. You can search the full use table at the Municode link below.

For the specific units at 3401–3405 E 12th St, you can also look up the property's zoning and any recorded conditions directly in **CompassKC** (the City's online permit and zoning portal), which will reflect any overlays or special use restrictions tied to those parcels. If there are prior Certificate of Occupancy records for those units, CompassKC will also show the previously approved occupancy/use for each space.

Resources:
- KCMO Zoning & Development Code (Chapter 88) – Use Tables: https://library.municode.com/mo/kansas_city/codes/zoning_and_development_code
- CompassKC (property/zoning lookup): https://www.kcmo.gov/city-hall/departments/city-planning-development/compasskc

KCMO e-Check Permit Office


---

## [14] C4.1 Monument sign at 3830-3835 Main Street
**Scores:** Correctness=9 | Completeness=10 | Faithfulness=10
**Reason:** The AI response provides a highly detailed, technically precise explanation of monument sign regulations for the specific location, citing exact ordinance sections and providing comprehensive guidance while remaining grounded in actual KCMO permit procedures.

### Inquiry
**Subject:** Sign Design Codes - monument sign at 3830-3835 Main Street

I am proposing signs to a potential client at 3830-3835 Main Street and wanted to see the rules/regulations around a possible Monument sign. Would we be allowed to erect a monument sign in between both buildings? It would not be in the public walkway and would not block traffic.

### Expected (Golden)
3830-3835 Main St. lies within the Main Street Corridor Overlay District and is subject to the signage regulations found in the Overlay Standards.

### Generated
Unfortunately, we are not able to forward or reproduce the full text of Ordinance 120783, § 1, 10-4-2012 as a document — the full ordinance text lives in the Kansas City Municipal Code (MuniCode), which you can access directly at the link below. That said, here is what we can tell you about monument sign requirements and your proposed project at 3830–3835 Main Street.

**On the Ordinance:** Ord. No. 120783, § 1, 10-4-2012 amended portions of Chapter 88 of the Zoning and Development Code (specifically sections in the 300 Series covering lot and building standards). The sign-specific regulations governing a monument sign proposal flow from **Code Section 88-445** and would also be subject to the underlying zoning district standards for that corridor.

**On the Monument Sign Between the Two Buildings:** Whether a monument sign is permitted between the two buildings depends on the base zoning district applicable to the property and whether the site is within any overlay district (the Main Street corridor may carry overlay provisions). Key things to verify before moving forward:

The proposed sign must comply with the accessory structure setback rules under **88-305-03-B**, which generally prohibit accessory structures (including freestanding signs) from being placed closer to the street than the principal building in a front or street-side yard. A location *between* two buildings rather than in the front yard could help with that, but the exact placement still needs to be evaluated against the specific district standards.

**On the Sign Permit and Signage Plan:** Regardless of placement, a sign permit application will be required, and per **88-445-10-A and 88-445-10-B**, a signage plan must be submitted that includes the sign type (monument), dimensions, sign area, materials, illumination type, landscaping, and precise location on the lot. No sign may be erected in contravention of the applicable design standards.

To get a definitive answer on whether that specific between-building location is approvable, we'd recommend first confirming the zoning district for 3830–3835 Main Street via the KCMO interactive map, then submitting your signage plan through the sign permit application process for staff review.

**Resources:**
- KCMO MuniCode Chapter 88 (Zoning & Development Code): https://library.municode.com/mo/kansas_city/codes/code_of_ordinances
- KCMO Zoning Map / Property Search: https://www.kcmo.gov/city-hall/departments/city-planning-development

KCMO e-Check Permit Office


---

## [15] C4.2 Projecting wall sign DX-15 zone
**Scores:** Correctness=8 | Completeness=9 | Faithfulness=10
**Reason:** The AI response provides a thorough, nuanced explanation of sign regulations that closely matches the expected technical guidance, with specific references to KCMO code sections and a clear recommendation to consult Development Services for final interpretation.

### Inquiry
**Subject:** Zoning DX-15 Downtown Mixed Use - 3 sided sign at 117 W 17th Street

We have a project at 117 W 17th Street zoned DX-15 Downtown Mixed Use. Our client wants to install a 3-sided radially mounted sign on their building at the Northwest corner. Does the square footage change on a 3-sided sign?

### Expected (Golden)
This appears to be a multi-tenant office building. The proposed sign is a projecting wall sign subject to 88-445-07 (Row 8 of the table) and 88-445-08-C.

### Generated
The knowledge base does not contain specific DX-15 sign allowance tables or a radially mounted sign definition with enough detail to give you exact square footage rules from retrieved content, so I want to be straightforward about what I can confirm versus what needs a planner's direct review.

**DX-15 Sign Regulations**

The DX (Downtown Mixed Use) districts are not as heavily documented in sign tables as the B2 series because they operate under the general commercial sign standards of Chapter 88-445, supplemented by any downtown overlay provisions that may apply to the specific address. The relative brevity of DX sign guidance compared to B2 is intentional — the DX districts rely heavily on the base sign standards rather than district-specific tables. A planner reviewing the parcel at 117 W 17th Street (Parcel ID 252046) will need to confirm whether any overlay district (e.g., a historic overlay or downtown special character district) applies on top of the base DX-15 standards, as those overlays can impose additional sign restrictions and require a signage plan per §88-445-10.

**3-Sided Radially Mounted Sign — Square Footage Measurement**

This is the key question, and it requires a direct staff determination. Under KCMO's sign regulations, the standard rule for multi-faced signs is that sign area is typically measured on **one face only** when the two faces are back-to-back (parallel) or form a V-shape with an interior angle of 45 degrees or less — in that case, only the larger face counts. However, a **3-sided (triangular/radially mounted)** sign does not fit neatly into the standard double-face exception, meaning **all three faces would likely be counted individually** and each face's area would need to comply with the applicable sign area allowance. This is a specific interpretation question that our Sign Plan Review staff will need to confirm in writing before you proceed.

Please submit this as a formal sign permit inquiry or pre-application question to Development Services so a planner can render an official interpretation for the three-sided configuration at the northwest building corner, along with confirming any overlay restrictions applicable to Parcel 252046.

KCMO e-Check Permit Office


---

## [16] C4.3 FIFA temporary signage across multiple zones
**Scores:** Correctness=7 | Completeness=8 | Faithfulness=9
**Reason:** The AI response provides a thorough and cautious analysis of the signage requirements, correctly referencing specific code sections and recommending staff follow-up, with only minor deviations from the expected response's exact details.

### Inquiry
**Subject:** 2026 FIFA temporary signage - multiple locations

Will KCMO be allowing temporary signage for FIFA? We have a client requesting signage for their existing buildings at three locations: 9201 State Line Road (Zone B2-2), 9400 Ward Parkway (Zone O-5), and 9450 Ward Parkway (Zone UR). Is outdoor advertising allowed in these zones?

### Expected (Golden)
9201 State Line Road (B2-2): wall signage subject to 88-445-07 (single-purpose building) and 88-445-08-C, see Row 9. 9400 Ward Parkway (O-5): same as above. 9450 Ward Parkway (UR): contact planning staff at pod@kcmo.org as the UR plan may have unique standards.

### Generated
There is no FIFA-specific temporary signage exception in our knowledge base, and the retrieved content is clear that KCMO is **not** creating event-specific allowances for FIFA/World Cup. Here is what we can confirm and what needs staff follow-up:

There is no FIFA-specific or special event signage exemption in the KCMO Zoning & Development Code. The City has explicitly confirmed it is **not** considering temporary or event-specific allowances tied to the FIFA 2026 World Cup — standard regulations remain in full effect for signage just as they do for other land use matters during that period.

Regarding the 60-day threshold and whether a permanent sign would be required: the knowledge base does not return a specific code provision on a "60-day temporary sign" rule that I can cite with confidence. That determination — including whether a temporary sign permit is available for the anticipated duration and whether any of the three locations would trigger permanent sign requirements — needs to be confirmed by our Sign Plan Review staff directly, as it is sign-type and zone-specific.

What I can confirm is that the **9450 Ward Parkway (UR zone)** location will require a signage plan as part of any final UR development plan per code section **88-445-10-A**, and any sign permit application at all three locations must include a signage plan per **88-445-10-B** covering type, size, materials, illumination, and location. The B2-2 and O-5 zones each have their own sign allowances under Chapter 88-445 that would govern what is permissible on those parcels.

The most efficient path forward is to submit a pre-application or sign permit inquiry through **CompassKC** for all three addresses so Sign Plan Review staff can assess the duration, sign type, and zone compliance simultaneously for each location.

Resources:
- CompassKC (permit applications): https://compasskc.kcmo.org/EnerGov_Prod/SelfService

KCMO e-Check Permit Office


---

## [17] C4.4 Signage eligibility at 7557 NW Cookingham Dr
**Scores:** Correctness=5 | Completeness=7 | Faithfulness=8
**Reason:** The AI response provides a comprehensive overview of signage regulations but misses the specific zoning determination (B4-5) and key prohibitions, while remaining grounded in KCMO code references and avoiding major hallucinations.

### Inquiry
**Subject:** Signage and Outdoor Advertising Eligibility - 7557 NW Cookingham Dr

I am conducting due diligence on 7557 NW Cookingham Drive (Platte County). Please confirm the zoning designation and whether on-premise signage (monument, pole, and/or wall signs) is permitted. Also confirm if the property is eligible for an outdoor advertising sign under Section 88-445-14 given its proximity to I-435.

### Expected (Golden)
Zoning: B4-5. On-premise signage details in table 88-445-07. Pole signs are prohibited. Oversized monument signs not allowed (minimum 15 acres required, property is 10 acres). Not eligible for outdoor advertising under 88-445-14 as the parcel abuts AG-R zoned land per 88-445-14-B1(d). All permits applied for in Compass.

### Generated
Here is a consolidated response to your due diligence questions for 7557 NW Cookingham Drive:

---

**Zoning Confirmation**

The official zoning designation for this parcel must be confirmed via the KCMO Zoning Map (Section 88-20). Our knowledge base does not return a property-specific zoning record for this address, so we strongly recommend verifying the current district — and whether any overlay districts (e.g., KCIA Airport District under Section 88-275, or an MPD/Master Planned Development under Section 88-280) apply — through the interactive zoning map at kcmo.gov or by submitting a formal zoning verification request. The applicable base district will directly govern which sign standards under Section 88-445 apply.

**On-Premise Signage Standards (Section 88-445)**

On-premise sign standards under Chapter 88-445 are tied directly to the base zoning district. Sign type (wall or monument), maximum sign area, height, illumination, and location are all district-specific. Any new or modified signage requires a signage plan submitted as part of development plan review (88-517), site plan review (88-530), special use permit review (88-525), or a standalone sign permit application, per Section 88-445-10-A. That signage plan must specify sign type, size and dimensions, materials, illumination type, landscaping, and precise location per 88-445-10-B.

**Outdoor Advertising / Off-Premise Signage (Billboards)**

Off-premise advertising (billboards, rental poster panels, paint boards) is a distinct regulated category under KCMO's licensing and sign code framework, separate from on-premise signage. Installation, maintenance, or repair of off-premise advertising requires a licensed Sign Contractor holding the appropriate Kansas City, Missouri certificate of qualification. Whether off-premise signs are permitted at all on this site depends on the confirmed zoning district — many residential-adjacent and overlay zones prohibit them outright. This requires a district-specific determination once zoning is confirmed.

**Buffer Requirements**

Where a site abuts or is in proximity to R (residential) zoning districts, screening and buffering requirements under Section 88-425-09 apply. Outdoor display or storage areas along side or rear property lines abutting R districts must be effectively screened by a solid wall, solid fence, or dense vegetative screen at least 6 feet in height (maximum 8 feet); masonry or wood only — chain-link is expressly prohibited (IB129 / 88-425-09-A). Additionally, under Section 88-405-05-F, where residential lots face a major street right-of-way, a minimum 30-foot no-build buffer tract is required. These buffer rules would also inform setback and placement constraints for any proposed signage structures.

**Permitting & Review Process**

A sign permit application must be accompanied by a signage plan meeting all 88-445-10-B specifications. Depending on the scope of development, this may be reviewed as part of a development plan (88-517) or site plan (88-530) process. Sign installation must be performed by a KCMO-licensed Sign Contractor. For off-premise/billboard structures, the licensing requirement applies separately from the land use permit.

Given the due diligence context, we recommend confirming the exact zoning district and any overlay designations as your first step, as all sign standards flow from that determination. You can use the KCMO online permit portal and zoning map for initial verification, and staff can provide a formal written zoning confirmation if needed for transaction purposes.

Resources:
- KCMO Zoning & Development Code (Chapter 88): https://library.municode.com/mo/kansas_city/codes/zoning_and_development_code
- Section 88-445 Signage Plan requirements: https://library.municode.com/mo/kansas_city/codes/zoning_and_development_code?nodeId=ZODECOKAMI_400_SERIESDEST
- Section 88-425-09 Screening & Buffering: https://library.municode.com/mo/kansas_city/codes/zoning_and_development_code?nodeId=ZODECOKAMI_400_SERIESDEST_88-425LASC_88-425-09SCBUOUUS

KCMO e-Check Permit Office


---

## [18] C4.5 Pylon sign height at 5701 Longview Rd
**Scores:** Correctness=5 | Completeness=7 | Faithfulness=8
**Reason:** The AI response provides a thorough and procedurally sound approach to the signage inquiry, but does not definitively state the specific height restriction as in the expected response, instead offering guidance on how to confirm the details.

### Inquiry
**Subject:** Signage - Sonesta Essential 5701 Longview Road

I am working on a signage package for a new Sonesta Essential at 5701 Longview Road, Kansas City, MO 64137. I would like to propose a hi-rise sign. Can you let me know if a 50-foot OAH pylon sign is allowable in that area?

### Expected (Golden)
The lot at 5701 Longview Rd. is zoned B3-2 with 2.611 acres. Per 88-445-07 a pylon sign of 50 feet would not be permitted. The sign would be allowed a maximum of 50 sqft in area and 6 feet in height.

### Generated
To give you a definitive answer on whether a 50' OAH pylon/hi-rise sign is permissible at 5701 Longview Road, the first critical step is confirming the zoning district for that parcel — the allowable freestanding sign height and area under Chapter 88-445 are directly tied to the specific zone designation. Our knowledge base returns the signage plan requirements under Section 88-445-10, but the detailed freestanding sign height tables by zone district were not retrieved in a way that lets me confirm a 50' sign outright.

Here is what we can confirm from the code: any signage proposal for a new commercial development like this hotel will require a **Signage Plan** submitted per Section 88-445-10, which must include sign type, dimensions, sign area, materials, illumination type, landscaping, and location. If the project is also subject to development plan or site plan review (88-517 or 88-530), the signage must be approved as part of that plan. No sign may be erected in contravention of the approved design standards.

To get a confirmed answer on the 50' OAH height allowance, please look up the parcel's zoning designation at the KCMO Property Search/iMap tool (linked below), then reference the sign regulations in Chapter 88-445 for that specific zone. Alternatively, staff can pull the zoning record and advise — please reply with the parcel ID if you'd like us to look it up directly.

Resources:
- KCMO Property/Parcel Search: https://www.kcmo.gov/city-hall/departments/city-planning-development/property-information-research
- Chapter 88-445 Sign Regulations (Municode): https://library.municode.com/mo/kansas_city/codes/zoning_and_development_code

KCMO e-Check Permit Office


---

## [19] C5.1 Townhome development permit process
**Scores:** Correctness=9 | Completeness=10 | Faithfulness=9
**Reason:** The AI response provides an extremely detailed and accurate breakdown of townhome permitting in Kansas City, closely matching the expected response while adding substantial additional context and specificity.

### Inquiry
**Subject:** Orchards at Shoal Creek - townhome development questions

We are developing a townhome community at 2 NW Shoal Creek Parkway. When we go for building permits, do townhomes fall under the residential code or commercial? What is the process for submitting and obtaining building permits? Where can I find permit requirements? Are there other governmental fees beyond water/sewer tap fees?

### Expected (Golden)
Townhomes of two units are residential (2018 IRC and 2021 IECC) — see IB100 and IB171-RE. Townhomes of three or more units are commercial (2018 IBC and 2021 IECC) — see IB110 series and IB171-CE. Plans submitted through Compass. Turnaround times and fee information on the Planning and Development webpage.

### Generated
Great information retrieved. Here is a comprehensive response:

---

**Re: Orchards at Shoal Creek – 2 NW Shoal Creek Parkway**

**Residential vs. Commercial Code**

Townhouses are reviewed and permitted under the **Kansas City Building and Rehabilitation Code (KCBRC)**, which is the residential code pathway — not the IBC commercial process — provided they meet the definition and limitations of townhouse construction (generally R-3 occupancy, one- and two-family/townhouse provisions). The KCBRC specifically recognizes "Residential Building Contractors" as licensed to construct townhouses. If any building in your community exceeds those limitations (e.g., more than 3 stories, unusual occupant load configurations), individual structures could shift to IBC R-2 classification, so your DPRC (Design Professional of Record in Charge) should confirm the occupancy classification for each building type in the code analysis.

**Permit Submission Process**

All plan submittals go through **CompassKC**, the City's online portal. Upon submission, the Plans Management Branch (PMB) performs a Quality Control Review (QCR) for completeness before routing plans to all applicable City departments simultaneously. Department comments are posted to CompassKC and automatically emailed to all applicant contacts. Once all departments grant full or partial approval, you'll be notified to apply for building permits under the sub-records tab in CompassKC. Note that the **plan submittal and the permit application are two separate steps** — permits are applied for after plan approval. For a project of this scale, you should also be aware of the partial/conditional permit option (IB123) if you want to begin certain phases before full plan approval is complete.

**Where to Find Requirements**

The primary reference documents are:

- **IB 110** (Parts C and D) — Plan submittal requirements and the DPRC application form, required for all applications resulting in a building permit
- **IB 13661** (the general commercial/multi-building permit bulletin) — covers QCR critical items, fees, resubmittal procedures
- **IB 115** — Express Review options if any individual structures qualify
- The **Building and Development Fee Schedule** on the CPD webpage includes the fee calculator for plan review and permit fees

All Information Bulletins are indexed at the CPD IB Index page linked in Resources below.

**Fees Beyond Water/Sewer Taps**

Yes, there are several other governmental fees to budget for:

- **Plan review fee**: ½ of the building permit fee, due at initial submittal. Permit fees are based on total construction value (labor + materials). Separate valuations, plan review fees, and permits are required for each separate building/structure.
- **Arterial Street Impact Fees (Ch. 39)**: Collected by the impact fee administrator **prior to building permit issuance**. Since Shoal Creek Parkway is north of the Missouri River, the **North Service Area** fee schedule applies. Townhouses would most likely be assessed as Multi-Family at **$437.00/dwelling unit** (discounted fee) or Single-Family Detached at **$715.00/dwelling unit**, depending on how the units are classified. Your impact fee administrator will confirm the applicable land use type.
- **Sidewalk/driveway ROW fees**: $81.00 per interior lot and $122.00 per corner lot, collected as part of the building permit fee.
- **Resubmittal fees**: 1/8 of the total permit fee (max $295) per resubmittal round if previously identified deficiencies remain uncorrected.
- **Fire code permit**: $120.00 if a separate fire code operational permit is required.
- There may also be **zoning/development plan administrative fees** if any amendments to an approved development plan are needed during the process ($244 + $4/dwelling unit for residential, not to exceed $678).

The Building and Development Fee Schedule on the CPD website has the full fee calculator and current schedule — I'd recommend running your construction valuation through it early for budget planning.

Resources:
- IB Index: https://www.kcmo.gov/city-hall/departments/city-planning-development/information-bulletin-ib-index
- Building & Development Fee Schedule: https://www.kcmo.gov/city-hall/departments/city-planning-development/building-and-development-fee-schedule
- CompassKC (permit portal): https://www.kcmo.gov/city-hall/departments/city-planning-development

KCMO e-Check Permit Office


---

## [20] C5.2 Design criteria frost depth wind velocity
**Scores:** Correctness=8 | Completeness=9 | Faithfulness=9
**Reason:** The AI response provides comprehensive, detailed, and accurate information about KCMO building code requirements, closely matching the expected response while adding substantial additional context and guidance.

### Inquiry
**Subject:** Kansas City Building Codes - Design Criteria

I need design criteria information for a project in Kansas City including frost depth, wind velocities, and exposure categories. Should I fully focus on the IBC 2018 for all these parameters?

### Expected (Golden)
For residential projects see IB100 and IB171-RE. For commercial projects see the IB110 series and IB171-CE. The IB Index can be accessed on the KCMO website.

### Generated
Yes, the **2018 IBC** is the correct starting point for all structural design parameters in Kansas City, MO — that is the adopted building code under Chapter 18 of the KCMO Code of Ordinances. For the specific parameters you are asking about, here is the guidance:

**Frost Depth:** The 2018 IBC directs you to the local authority's adopted frost depth. Kansas City, MO uses a **frost depth of 30 inches**, which is consistent with the frost line established for this region. This value should be noted on your foundation drawings.

**Wind Speed & Exposure Category:** These are derived directly from **ASCE 7** (referenced by 2018 IBC Chapter 16). Wind design data — including basic wind speed maps and exposure category definitions — are found in **ASCE 7, Chapter 26–27**. For Kansas City, the applicable basic wind speed is typically **115 mph** (Risk Category II) per the ASCE 7-16 wind speed maps, but your licensed engineer of record must confirm the exact value based on the Risk Category of your specific structure. Exposure Category (B, C, or D) is site-specific and must be determined by your engineer based on the surrounding terrain at the project site.

**Structural Submission Requirements:** Per our plan submittal standards (confirmed in our bulletin records), your structural calculations must list design load combinations per **IBC §1605.1**, snow loads per **IBC §1608 / ASCE 7 Chapter 7**, live loads per **IBC Table 1607.1**, and wind loads per ASCE 7. The structural drawings submitted for permit must call out all of these parameters explicitly.

**Bottom line:** Yes, focus on the **2018 IBC and its referenced standard ASCE 7-16** for all of these parameters. There is no separate KCMO local amendment sheet that overrides the IBC wind/exposure provisions — those values come directly from the code's referenced standards and your engineer's site assessment. The frost depth of 30" is the locally established value to apply to your foundation design.

If your engineer needs formal written confirmation of the frost depth or any locally adopted amendments for the project record, that is something a plan reviewer can confirm in writing — please submit that request through the e-Check system with your project address included.

KCMO e-Check Permit Office


---

## [21] C5.3 Steel storage building permit requirements
**Scores:** Correctness=9 | Completeness=10 | Faithfulness=10
**Reason:** The AI response comprehensively addresses all key points in the expected response, including Missouri licensing requirements, specific drawing needs, foundation considerations, and zoning/floodplain issues, with precise and accurate KCMO-specific details.

### Inquiry
**Subject:** Building Permitting Questions - 911 Blue Ridge Road steel building

We have a client at 911 Blue Ridge Road MO 64137 wanting a galvanized steel building 60x100x17 for garage storage. Do you require site-specific or are generic drawings sufficient? Any specific foundation specs? What fees are needed?

### Expected (Golden)
Plans must be submitted per IB110-C sealed by a Missouri-licensed design professional. Plans must adhere to the 2010 IECC per IB171-CE. Foundation details in IB110-C. Building must adhere to metal building standards. The parcel is split-zoned M1-5/R-80 — indoor warehousing is not permitted in residential zones. The parcel is in the floodplain with buildable area limitations.

### Generated
Here are the answers to all three questions:

**Drawings — Generic vs. Site-Specific**

Generic drawings are not sufficient on their own. KCMO requires that all plans, specifications, and structural calculations bear the seal of an architect or engineer **registered to practice in the State of Missouri**. For a prefabricated metal building, the submittal must include the prefabricated metal building plans (manufacturer's package is acceptable) along with Missouri-sealed structural calculations and a site plan specific to 911 Blue Ridge Road. The structural calculations must address site-specific design loads per IBC §1605.1, including snow loads (ASCE 7 Chapter 7), wind loads, and live loads for the storage use category. Your manufacturer's 140 MPH / 35 PSF certification is a good start, but the plans reviewer will verify those values against the KCMO/ASCE 7 design requirements for this specific location.

**Foundation / Soils**

A soils report or soils design information is required when footing and foundation soil bearing capacity exceeds 2,000 PSF. If your foundation design assumes a bearing capacity at or under 2,000 PSF, you may be able to proceed without a full geotechnical report — but you must still provide foundation details on the drawings. The foundation for this building size will need to demonstrate compliance with the structural load path, and garage/storage slabs must be designed for a minimum 50 PSF live load and 2,000 lb concentrated load. Whether a full soils report is triggered will depend on your proposed footing design; we recommend your Missouri-licensed engineer make that determination and note it explicitly on the plans. You should also check whether this parcel falls within a FEMA floodplain, which would require a separate Floodplain Development Permit (IB 120).

**Fees**

Permit fees are based on the **total value of all construction work, materials, and labor**. A plan review fee of **½ the building permit fee** (based on building permit valuation) is due at initial plan submittal. The fee is calculated using the online fee calculator linked below. Resubmittal fees are 1/8 of the total permit fee (max $295.00) if deficiencies from a prior review remain uncorrected.

Resources:
- Fee Calculator & IB Index: https://www.kcmo.gov/city-hall/departments/city-planning-development/building-and-development-fee-schedule
- Information Bulletin Index (IB 110, IB 120, IB 123): https://www.kcmo.gov/city-hall/departments/city-planning-development/information-bulletin-ib-index

KCMO e-Check Permit Office


---

## [22] C5.4 Accessory storage structure at nursery
**Scores:** Correctness=10 | Completeness=10 | Faithfulness=10
**Reason:** The AI response precisely matches the expected response by confirming the permissibility of the storage structure, providing detailed zoning code references, and offering comprehensive guidance on regulatory requirements.

### Inquiry
**Subject:** 5901 NE 96th Street - 1200 sf accessory storage structure

I have a question about 5901 NE 96th Street, a nursery/landscape business. We would like to see if there are any general prohibitions against placing an approximately 1200 sf accessory storage structure on this site.

### Expected (Golden)
Construction of a new 1,200 sqft outbuilding should be permissible at 5901 NE 96th St. It would be considered a new commercial structure requiring full plans per IB110-C and IB171-CE.

### Generated
There is no general prohibition against placing an accessory storage structure on a lawfully established nonresidential property like a nursery/landscape business. Under code section 88-305-01-A, accessory uses and structures are permitted in connection with any lawfully established principal use unless otherwise expressly provided in the Zoning and Development Code. A storage structure serving a nursery/landscape operation would readily meet the "accessory" classification criteria under 88-305-01-B — it would be subordinate to the principal use, contribute to its operational necessity, and is customarily associated with that type of business.

The key regulatory framework that would govern your structure is 88-305-03 (Lot and Building Standards in Nonresidential Districts). The main points to be aware of as you plan your submittal: the lot and building standards of the underlying zoning district apply to the accessory structure; the structure cannot be placed in the front or street side yard (i.e., it may not be closer to the street than the principal building); and all other setback standards of the base zoning district apply. We don't have the specific zoning district for this parcel pulled up here, so you'll want to confirm the exact setback dimensions in your district via CompassKC before finalizing placement.

One practical note: to qualify as "accessory," the structure must be subordinate to the principal building in terms of area, extent, and purpose. At 1,200 sf, that subordinate relationship will need to be evident relative to your principal structure — this is generally straightforward for a commercial nursery/landscape site but is worth keeping in mind as you document the permit application. There are no size caps specific to nonresidential accessory structures in the code sections retrieved, unlike in residential districts, so the underlying district's lot coverage and bulk standards will be the governing limits.

You can look up the current zoning designation and any overlay districts at CompassKC (https://compasskc.kcmo.org) to confirm your specific setback requirements before submitting.

KCMO e-Check Permit Office


---

## [23] R1.1 Setback requirements for vacant R-6 lot
**Scores:** Correctness=7 | Completeness=6 | Faithfulness=9
**Reason:** The AI response provides a thorough and cautious explanation with multiple references to KCMO code sections, but does not definitively answer all specific setback requirements, instead directing the user to look up precise details.

### Inquiry
**Subject:** Setback requirements for 507 NW Sagamore Lane

I am writing to request the specific setback requirements for 507 NW Sagamore Lane, Kansas City, MO 64116. The lot is zoned R-6. I need front yard setback (and whether neighborhood averaging applies), side yard setbacks, rear yard setback, maximum lot coverage, and whether a 100% replacement area is needed for the septic system.

### Expected (Golden)
The parcel at 507 NW Sagamore Ln. is designated as infill, meaning setbacks are determined by 88-110-07. For the septic system, whether a 100% replacement area is needed depends on design requirements and should be left to a design professional.

### Generated
The knowledge base is not returning the specific R-6 bulk/dimensional standards table from Chapter 88-120 in a format that allows me to quote exact numbers with confidence. Here is what I can confirm from the retrieved content, along with what will require a direct code lookup on your end:

---

**Important note on "R-6" in KCMO's current Zoning & Development Code (Chapter 88)**

The retrieved content confirms that the former "R-6 High Apartments Provisional" district was converted to **Residential 0.3 (R-0.3)** under the current Chapter 88 zoning code. Before proceeding, please verify in the Parcel Viewer whether the designation shown is legacy R-6 or current R-0.3 — these carry different dimensional standards. If the parcel viewer is showing "R-6," it may be displaying a pre-conversion label.

**Front Yard Setback / Neighborhood Averaging**

The front setback for the applicable R district is set by the bulk and density table in Chapter 88-120. Neighborhood averaging (using the average front setback of existing structures on the same block face) is a recognized mechanism in Kansas City's zoning code for infill residential lots, but I cannot confirm the exact triggering conditions or the specific R-0.3/R-6 front yard depth from the retrieved content. You should look up §88-120 in Municode directly for the table, and §88-610-03 for infill lot standards.

**Side Yard Setbacks**

Side yard minimums are established in the district's bulk/density table under §88-120. The retrieved content does not surface those specific numbers for R-6/R-0.3 in a citable form here. Staff confirmation against the §88-120 table is needed for exact figures.

**Rear Yard Setback**

Same as above — the rear yard minimum is in the §88-120 table for the district. Accessory structures in residential districts must be set back at least 1.5 feet from rear property lines (§88-305-02-B), but the principal structure rear setback will be larger and is in the district table.

**Maximum Lot Coverage**

Maximum lot coverage is also specified in the §88-120 bulk/density table by district. The retrieved content does not surface a specific percentage for R-6/R-0.3 that I can cite with confidence.

**Septic System / 100% Replacement Area**

Septic system permitting and the requirement for a 100% replacement drainfield area is regulated by the Kansas City Health Department (Environmental Health Division), not through the City Planning & Development Department. You will need to contact them directly for that determination, as it depends on soil testing and lot conditions specific to 507 NW Sagamore Lane.

---

The quickest path to confirmed dimensional standards is to look up the §88-120 district tables directly in Municode (link below), or to submit a pre-application inquiry through our department so a planner can pull the exact table row for the confirmed district designation.

Resources:
- KCMO Chapter 88 Zoning & Development Code (Municode): https://library.municode.com/mo/kansas_city/codes/zoning_and_development_code
- KCMO Parcel Viewer: https://www.kcmo.gov/city-hall/departments/city-planning-development/parcel-viewer

KCMO e-Check Permit Office


---

## [24] R1.2 SIP panel construction allowed
**Scores:** Correctness=10 | Completeness=10 | Faithfulness=10
**Reason:** The AI response fully matches the ground truth that SIP construction is allowed, provides comprehensive details about code compliance, and uses authentic KCMO permit information sources.

### Inquiry
**Subject:** SIP panel construction codes KCMO

I am trying to find the building codes for SIP panel construction and see if these panels meet the current requirements of KCMO.

### Expected (Golden)
SIP construction is allowed.

### Generated
KCMO does not have a specific information bulletin dedicated solely to Structural Insulated Panels (SIPs); however, SIP construction is governed under the city's adopted building codes and the alternative materials provision.

**Governing Codes:** KCMO has adopted the 2018 International Building Code (IBC). SIPs are addressed under IBC Chapter 26 (Plastic) and Chapter 23 (Wood) depending on facing materials, and must meet the applicable structural, fire-resistance, and energy code requirements. For residential construction, the 2018 International Residential Code (IRC) Section R610 specifically covers SIP construction.

**Alternative Materials Pathway:** If your specific SIP product is not covered prescriptively by the adopted code, KCMO's building regulations allow for approval of alternative materials and methods. Per the city's building code, the Building Official will approve an alternative material or method of construction that is found to be "at least the equivalent of that prescribed in quality, strength, effectiveness, fire resistance, durability, safety and sanitation." You would need to submit sufficient evidence — typically a current ICC Evaluation Service (ICC-ES) report or equivalent third-party testing documentation — to substantiate the product's compliance.

**What to Submit:** When you apply for your permit, your construction documents should include structural calculations (required for new buildings per IB 110-C), energy code compliance documentation showing R-values meeting the 2021 IECC (KCMO's currently adopted energy code), and any manufacturer's ICC-ES evaluation report for the specific SIP product being used. If special inspections are required for the structural assembly, those must be identified at permit application per the CPD Special Inspections Manual.

For a preliminary code review on a SIP project before full plan submittal, you can request a Preliminary Code Review meeting through CompassKC, which is recommended for non-conventional construction methods.

Resources:
- IB Index (IB 110-C, IB 171, IB 172): https://www.kcmo.gov/city-hall/departments/city-planning-development/information-bulletin-ib-index
- CompassKC permit portal: https://compasskc.kcmo.org/EnerGov_Prod/SelfService#/home

KCMO e-Check Permit Office


---

## [25] R1.3 Firewall inspection between house and garage
**Scores:** Correctness=9 | Completeness=10 | Faithfulness=10
**Reason:** The AI response precisely matches the expected response with accurate technical details about firewall inspection requirements, citing specific code sections and providing clear guidance consistent with KCMO permit procedures.

### Inquiry
**Subject:** Firewall inspection between house and garage required?

Do I have to have the firewall between the house and the garage inspected? The inspector said we need to call it in but my sheetrocker is confused. They do roughly 30-40 houses a month all over Kansas City and never call in an inspection for the drywall. Is the inspector accurate?

### Expected (Golden)
The inspector is 100% correct — it will need a fire wall assembly inspection, which is a 2-part inspection: first the framing, then the screw pattern of the 5/8th fire rock on both sides as shown on the plans.

### Generated
The inspector is correct, and this applies to residential construction — not just commercial. Under 2018 IRC Sections R302.6 and Table R302.6, the garage must be completely separated from the residence by a minimum of ½" gypsum board applied to the garage side. If there are habitable rooms above the garage, 5/8" Type X gypsum board is required on the ceiling. This is a life-safety fire separation requirement, not something unique to commercial work.

The fact that your sheetrocker's crews don't typically call in this inspection doesn't mean it isn't required — it means it has likely been getting skipped. The separation wall between an attached garage and the living space is specifically something CPD inspects to verify correct material and installation before it gets covered up or finished. The inspector flagging this is doing exactly what's expected.

To move forward, ensure the gypsum board on the garage side is properly installed per the above standards, then schedule the inspection through the permit so CPD can verify compliance before the work proceeds.

KCMO e-Check Permit Office


---

## [26] R1.4 Bath fan venting into attic grandfathered
**Scores:** Correctness=10 | Completeness=10 | Faithfulness=10
**Reason:** The AI response precisely matches the expected response with accurate IRC code references, correct interpretation of grandfathering, and detailed explanation of ventilation requirements.

### Inquiry
**Subject:** DIY bathroom remodel - bath fan venting into attic

DIY remodel of bathroom, replacing tub with shower. In the past they put in a bath fan above tub that vented into the attic. Would putting in a new bath fan venting into the attic be grandfathered in? If not, I will not have a bath fan since the window is bigger than 3 sq ft.

### Expected (Golden)
No, a new or replaced bath fan cannot vent into the attic. Under IRC 2018 any new mechanical ventilation must discharge outdoors. Grandfathering only applies if the old setup is left completely untouched. A bath fan is not required if you have an operable window of at least 3 sq ft with 1.5 sq ft openable per IRC R303.3.

### Generated
The knowledge base doesn't have specific IRC bathroom fan ventilation code sections in its retrieved documents, so I'll provide the accurate answer based on the 2018 IRC (which KCMO has adopted) and the nonconformity framework that did come back clearly.

---

**Venting into the attic — no, this cannot be grandfathered for new work.** The existing fan venting into the attic was a pre-existing nonconformity that could remain untouched, but the moment you pull a permit and install a new fan (or replace the existing one), that installation is new work and must meet current code. Under the 2018 IRC (KCMO's adopted code), Section M1506.2 requires exhaust fans to discharge to the **outdoors** and specifically prohibits discharge into an attic, crawl space, or other interior space. "Grandfathering" under Chapter 88-610 applies to structures and uses that remain as-is — it does not allow new installations to be built to an obsolete standard.

**Your window-only plan is valid.** Under IRC Section R303.3, bathrooms are not required to have mechanical ventilation if they have a window with a minimum openable area of 1.5 sq ft (not 3 sq ft — that is the glazing area for light, per R303.1). If your window meets that openable-area threshold, you are fully code-compliant without any fan at all, and that is the cleanest path given your space constraints.

**The 3-foot separation rule** you're referencing applies to exhaust duct termination points relative to openings like windows and doors (IRC M1506.2). If you ever do choose to add a fan later, the duct would need to terminate at an exterior wall or roof cap at least 3 ft from any operable window or opening — which, as you note, may be impractical in a small bathroom. Omitting the fan entirely and relying on the compliant window is a perfectly acceptable code solution.

KCMO e-Check Permit Office


---

## [27] R1.5 Nailing pattern code reference
**Scores:** Correctness=10 | Completeness=10 | Faithfulness=10
**Reason:** The AI response precisely matches the expected response by referencing the exact IRC code section (2018 IRC 602.3), provides comprehensive technical details, and uses only verifiable KCMO permit information.

### Inquiry
**Subject:** Nailing pattern code reference for blocking

My question is about the additional blocking we were told we need to add for a 6/12 nailing pattern. Can you point me to the portion of the current code KC is using that this falls under? I need it to explain to the homeowner what the additional costs and change order will be for.

### Expected (Golden)
Please see 2018 IRC 602.3 for details on nailing patterns.

### Generated
The knowledge base doesn't contain a specific document that directly cites the 6"/12" nailing pattern and associated blocking requirement in KCMO's adopted code. However, I can point you in the right direction based on what KC is currently using.

Kansas City adopted the **2018 International Residential Code (IRC)**. The 6"/12" nail spacing pattern (6" on-center at panel edges, 12" on-center in the field) is governed by **IRC Table R602.3(1)** — *Fastener Schedule for Structural Members* — and **IRC Table R602.3(2)**, which covers wood structural panel wall sheathing. When a tighter edge nailing pattern like 6"/12" is specified (typically driven by wind or lateral load design), panel edges that fall in the middle of a stud bay require **blocking** to provide the necessary nailing surface, as the nails must land on solid framing per the table requirements.

The specific blocking requirement flows from the fact that IRC Table R602.3(1) mandates nails be driven into framing members — if there's no framing at a panel edge, blocking must be added to satisfy that condition. This is a standard interpretation enforced during framing inspection and is consistent with what Daniel communicated to Brad.

For your change order documentation with the homeowner, referencing **2018 IRC Table R602.3(1), Table R602.3(2), and Section R602.3** should be sufficient to justify the additional blocking scope and cost.

KCMO e-Check Permit Office


---

## [28] R2.1 Detached garage requirements
**Scores:** Correctness=9 | Completeness=10 | Faithfulness=10
**Reason:** The AI response comprehensively covers all key points from the expected response, provides detailed zoning and permit information specific to KCMO, and includes accurate references and links to official city resources.

### Inquiry
**Subject:** 1 car detached garage - requirements, permits, cost

I would like to inquire about all information needed to have a 1 car detached garage put up on my property. What are the requirements for locations, size, permits, cost, plans, and all other details?

### Expected (Golden)
A detached accessory structure requires plans submitted for review and approval prior to permits. Must be built to 2018 IRC and if conditioned 2021 IECC — see IB100 and IB171-RE. If under 200 sqft no plan submittal or permitting is required per the permit-exempt work webpage. All detached accessory structures must comply with zoning regulations in IB122.

### Generated
Here is a full breakdown of what you need to know for constructing a detached 1-car garage in Kansas City, Missouri:

---

**Permit Requirement**
A building permit is required to construct a detached garage. You will need to submit plans for review. Permit and plan review fees are based on the total value of all construction work, materials, and labor. A plan review fee of ½ the building permit fee is due at initial plan submission. You can estimate your fees using the city's fee calculator at https://www.kcmo.gov/city-hall/departments/city-planning-development/building-and-development-fee-schedule.

**Location (Setbacks) — per Zoning Code §88-305-02-B**
The garage cannot be placed in the front yard or street side yard — it must be behind the principal building line. Key setback rules are:
- At least **1.5 feet** from rear property lines (unless accessed from an alley, in which case it may be built to the alley line).
- At least **1.5 feet** from interior side property lines.
- On corner lots, it may not be closer to the street than the principal building line in the rear yard, or must be set back at least **15 feet**, whichever is less.
- Must be at least **10 feet** from all other accessory or principal buildings on the same lot.

**Size (Area) — per Zoning Code §88-305-02**
The combined footprint of all detached accessory buildings on the lot cannot exceed **40% of the actual rear yard area**. The garage must also be subordinate in size and purpose to the principal building (your home).

**Height — per Zoning Code §88-305-02-C**
The maximum height for a detached garage is **16 feet**. For roofs with a slope greater than 1 inch to the foot, height is measured as the average of the top plate height and the roof ridge height.

**General Zoning Rules — per §88-305-01**
The garage must be on the same lot as your home, and it must be built at the same time as or after the principal building — it cannot precede the house. Its use must be subordinate to and in support of the primary residence.

**Variances**
If your proposed garage cannot meet any of the setback, height, or area standards, you may apply for a variance through the Board of Zoning Adjustment (BZA).

**Plans**
Construction drawings will need to be submitted as part of your permit application. Permits and plan review are managed through the City's online permitting system, CompassKC.

The exact permit fee will depend on your project's valuation, which is determined at time of application. If you'd like to apply or check current permit status, you can do so through CompassKC at https://compasskc.kcmo.org.

---

**Resources:**
- Fee Schedule: https://www.kcmo.gov/city-hall/departments/city-planning-development/building-and-development-fee-schedule
- CompassKC Permits Portal: https://compasskc.kcmo.org
- Board of Zoning Adjustment (for variances): https://www.kcmo.gov/city-hall/departments/city-planning-development/about-the-board-of-zoning-adjustment-bza

KCMO e-Check Permit Office


---

## [29] R2.2 Setbacks and easements for detached structure
**Scores:** Correctness=5 | Completeness=7 | Faithfulness=8
**Reason:** The AI response provides useful guidance and references for obtaining setback and easement information, though it does not directly state the specific details about the parcel's easements as the expected response would.

### Inquiry
**Subject:** Setback and Easements - 9325 Madison Avenue

Could you please verify setback and easements on a customer's property at 9325 Madison Avenue KCMO 64114?

### Expected (Golden)
No easements are present on the parcel at 9325 Madison Ave. For setbacks for detached accessory structures please see IB122.

### Generated
Unfortunately, we are not able to accommodate phone call requests through the e-Check inbox — this channel is for written responses only. Additionally, setback and easement details for a specific parcel like 9325 Madison Avenue are property-specific and depend on the recorded plat, zoning district, and any deed restrictions or utility easements on file, which cannot be verified through a general knowledge base lookup.

To get the exact setback and easement information for this property, you have two self-service options that will give you the most accurate and official data:

**KCMO iSite (GIS Mapping Portal)** — Search the parcel at 9325 Madison Avenue to view zoning district, lot dimensions, and mapped easements: https://data.kcmo.org

**Jackson County Assessment / Recorder of Deeds** — Recorded plats and easement documents tied to the parcel are on file with the Jackson County Recorder: https://www.jacksongov.org

If a setback **variance** is needed, that is handled through the Board of Zoning Adjustment (BZA) via the City Planning & Development – Development Management Division.

KCMO e-Check Permit Office


---

## [30] R2.3 Deck and screened porch survey requirement
**Scores:** Correctness=9 | Completeness=10 | Faithfulness=8
**Reason:** The AI response provides a highly detailed and nuanced explanation that matches the core requirement while adding valuable context, with only minor potential discrepancies in specific code reference details.

### Inquiry
**Subject:** Residential deck and screened porch - site documentation required

I'm planning a residential project in Kansas City MO (ZIP 64157): a 14x24 deck with composite decking and aluminum guard/handrails, and a 14x16 gable roof over a screened-in porch attached to the dwelling. The structure will be more than 10 feet from the property line. Is a sealed/staked survey required or will a site plan suffice?

### Expected (Golden)
Per IB100 Part B, a sealed survey is required if new construction is taking place less than 10 feet from a property line. If the project will be greater than 10 feet from the property line, a site plan is all that is required.

### Generated
Here is the answer based on the current survey requirements in IB 110 Part D (effective January 1, 2024):

**Open Deck (14' x 24'):** Because this is a one- or two-family residential open deck located more than five feet from a property line — confirmed via KCMO GIS or other vetted documentation — it qualifies for **Exception 1** and requires only a **site plan (plot plan), not a sealed/staked survey**. Your KCMO GIS printout with measurements annotated is acceptable as the "vetted documentation" to support that exception.

**Screened Porch with Gable Roof (14' x 16'):** This is where the two elements diverge. The screened, roofed porch is a **covered addition that changes the exterior envelope of the structure**, and the open-deck exception is written specifically for open decks. A roofed/enclosed addition does not fall under Exception 1, which means the **default rule applies: a sealed land survey showing existing and proposed construction is required** for that portion of the scope. Because both structures are being permitted together in one submittal, you will need the sealed survey to cover the screened porch addition; it should show both the porch and the deck on the same document.

In short: if you submitted the deck alone, a site plan would suffice. With the covered screened porch included, a sealed/staked survey is required for the full submittal package. You should have a licensed Missouri land surveyor prepare a survey showing all property lines, the existing dwelling footprint, and the proposed deck and screened porch with dimensions to property lines.

Resources:
- IB Index (IB 110 Part D and related bulletins): https://www.kcmo.gov/city-hall/departments/city-planning-development/information-bulletin-ib-index

KCMO e-Check Permit Office


---

## [31] R2.4 Detached garage setback requirements
**Scores:** Correctness=9 | Completeness=10 | Faithfulness=8
**Reason:** The response provides comprehensive, detailed setback information that appears to be grounded in KCMO zoning codes, with only minor potential uncertainty about the specific code section citation.

### Inquiry
**Subject:** Detached garage setbacks - 36x30 garage

Proposing a detached garage 36 feet long by 30 feet wide. What are the boundary setbacks off the property line?

### Expected (Golden)
Please review IB122 for information on setbacks for residential detached accessory structures.

### Generated
Here are the residential setback requirements for a detached garage under KCMO Zoning Code §88-305-02-B:

**Rear property line:** 1.5 feet minimum (no setback required if the garage is accessed from an alley abutting the rear P/L).

**Interior side property lines:** 1.5 feet minimum.

**Corner lots:** The garage may not be closer to the street than the principal building line in the rear yard, or 15 feet — whichever is less.

**Separation from other structures:** The garage must be at least 10 feet from all other accessory and principal buildings on the same lot.

**Front/street side yard:** Not permitted — the garage cannot be placed closer to the street than the principal building.

A couple of additional items relevant to your 36' x 30' (1,080 sq. ft.) garage: the total footprint of all detached accessory buildings combined cannot exceed 40% of your actual rear yard area, so make sure the math works on your lot. Maximum height for a detached garage is 16 feet. If your lot's rear yard area doesn't accommodate the footprint, or you need relief from any setback, a variance can be requested through the Board of Zoning Adjustment.

KCMO e-Check Permit Office


---

## [32] R2.5 Attached vs detached garage requirements
**Scores:** Correctness=8 | Completeness=9 | Faithfulness=9
**Reason:** The AI response provides a comprehensive and detailed overview of garage requirements with specific KCMO code references, closely matching the expected response while adding more depth and context.

### Inquiry
**Subject:** Permitting process and code requirements for garage

I'm reaching out regarding permitting process and code requirements for either a detached or attached garage. I'm just beginning to research my options for a building and wasn't able to locate city requirements and limitations of materials, heights, etc.

### Expected (Golden)
See IB122. The garage must maintain at least 10 feet from the house and any other structure. Plans and a permit are required if the garage is larger than 200 sqft. Submit plans via CompassKC under 'Detached Residential Accessory Building'. See IB171-RE for energy code if conditioned. See IB146 if acting as own tradesperson.

### Generated
Here's a summary of the key zoning and building code requirements for a detached or attached garage in a residential district in Kansas City, MO:

**Setbacks (Code §88-305-02-B)**
Accessory buildings cannot be placed in front or street side yards — they must be located behind the principal building line. The minimum rear yard setback is 1.5 feet (except for garages accessed from an alley, which may be built on the alley line). The minimum interior side setback is also 1.5 feet. On corner lots, the structure cannot be closer to the street than the principal building line, or must be set back at least 15 feet, whichever is less. The garage must also be at least 10 feet from all other buildings on the same lot.

**Height (Code §88-305-02-C)**
A detached garage may not exceed 16 feet in height. For roofs with a slope greater than 1 inch to the foot, height is measured as the average of the top plate height and the ridge height.

**Footprint/Area**
More than one detached garage is allowed on a lot, but the total combined footprint of all detached accessory buildings cannot exceed 40% of the actual rear yard area.

**Attached Garage — Fire Separation (2018 IRC §R302.5 & §R302.6)**
For an attached garage, the garage must be fully separated from the living space. The wall on the garage side requires minimum ½-inch gypsum board; if there is habitable space above the garage, that separation must be at least 5/8-inch Type X gypsum board. Doors between the garage and living areas must be solid wood (minimum 1-3/8 inches thick) or 20-minute fire-rated doors. No openings are permitted from the garage into sleeping rooms.

**General**
The garage must be constructed after or in conjunction with the principal dwelling — it cannot be built before the home. The specific setback requirements from your base zoning district also apply, so the exact minimums for your lot will depend on your zoning classification (e.g., R-7.5, R-6, etc.). You can look up your property's zoning at the KCMO parcel viewer.

If your specific zoning district has more restrictive setbacks than the accessory structure minimums noted above, the more restrictive standard applies. If you need a variance from any of these standards, that would go through the Board of Zoning Adjustment.

Resources:
- KCMO Board of Zoning Adjustment: https://www.kcmo.gov/city-hall/departments/city-planning-development/about-the-board-of-zoning-adjustment-bza

KCMO e-Check Permit Office


---

## [33] R3.1 New residential build permit process
**Scores:** Correctness=9 | Completeness=10 | Faithfulness=10
**Reason:** The AI response precisely matches the expected guidance, provides comprehensive details about the KCMO permit process, references specific information bulletins, and uses accurate city-specific terminology and procedures.

### Inquiry
**Subject:** New Residential Build Permit process

We are looking to build in Kansas City and need to know the process for a New Residential Build Permit. Is there a permit to fill out? Please send the application and a schedule of the build process.

### Expected (Golden)
Review IB100 and IB171-RE for minimum plan submittal requirements. Plans must be submitted, reviewed, and approved prior to permits. For new builds file 'Construction of a New Single Family Home' in Compass. Plan review times on the KCMO webpage.

### Generated
Here is a full overview of the new residential building permit process in Kansas City, Missouri:

**How to Apply — There Is No Standalone Paper Application Form**
KCMO does not use a traditional fillable permit application form for new residential construction. Instead, the process begins with a **plan submittal** to CPD's Plans Review Division. The permit application itself is a separate, subsequent step that occurs *after* plans are approved. Submittals and permit applications are handled through the City's e-Permits portal at kcmo.gov.

**The General Process**
1. **Plan Submittal** — Submit construction drawings and required documents to CPD Plans Review for review against the Kansas City Building & Rehabilitation Code (KCBRC). Plans must be complete and include site plans, structural, mechanical, electrical, and plumbing drawings as applicable.
2. **Plans Review** — CPD staff reviews for code compliance. If deficiencies are noted, a resubmittal is required (resubmittal fee = 1/8 of total permit fee, max $295).
3. **Permit Issuance** — Once plans are approved, you apply for and obtain the building permit. Note: all permittees must hold a valid City of Kansas City business license. Trade work (electrical, plumbing, mechanical) requires separate sub-permits obtained by the licensed trade contractor performing that work.
4. **Inspections** — Required inspections are conducted by CPD throughout construction (footings, slabs, framing, etc.). Third-party inspections are available under certain conditions per Information Bulletin IB104.
5. **Certificate of Occupancy** — Issued upon successful final inspection and project completion.

**Express Review Option**
For new single-family house construction, a scheduled Express Review is available per **Information Bulletin IB115**, but note it is limited to bona fide homeowners intending to live in the building, requires two consecutive time blocks, and no more than three persons may attend. Eligibility is determined by CPD Plans Review staff based on project complexity.

**How Permit Fees Are Calculated**
Permit fees are based on the **total value of all construction work — materials and labor combined** — for which the permit is issued. A plan review fee equal to **½ of the building permit fee** (based on building permit valuation, including site work) is due at the time of initial plan submittal. You can estimate fees using the Fee Calculator on the CPD website. Sidewalk/driveway fees within the right-of-way are collected as part of the building permit fee ($81 for interior lots, $122 for corner lots).

**Partial/Conditional Permits**
If needed, partial or conditional permits can be requested after initial review is complete by all City departments involved — see **Information Bulletin IB123** for that process.

Since Suma Design, Inc. is a design firm (not a bona fide homeowner), the Express Review new-house pathway would not apply to your projects; standard plan submittal through e-Permits is the correct route. The full Information Bulletin index, fee calculator, and e-Permits portal are your key starting points.

Resources:
- Fee Calculator & Building/Development Fee Schedule: https://www.kcmo.gov/city-hall/departments/city-planning-development/building-and-development-fee-schedule
- Information Bulletin Index (IB104, IB115, IB123, and all others): https://www.kcmo.gov/city-hall/departments/city-planning-development/information-bulletin-ib-index

KCMO e-Check Permit Office


---

## [34] R3.2 Demolition and rebuild process
**Scores:** Correctness=9 | Completeness=10 | Faithfulness=10
**Reason:** The AI response thoroughly addresses all key points in the expected response, provides detailed and accurate information about KCMO permit processes, and includes specific references to city codes and resources without inventing information.

### Inquiry
**Subject:** Demolition and rebuild questions - 6931 Prospect Ave

I have questions regarding demolition and rebuild for 6931 Prospect Ave. Is it possible to work with one person? Do you have preferred plumbers, architects, surveyors? What is allowed for rebuild in this area?

### Expected (Golden)
See IB107 for demolition permit and inspections. The city cannot recommend design professionals. The property at 6931 Prospect is zoned B3-2 — allowable uses on the zoning and development code website.

### Generated
Here are answers to your three questions:

**1. Who to work with and in what order**

There is no single point of contact who handles both demo and rebuild end-to-end — different city staff and divisions are involved at different stages. The recommended sequence is: (a) start with a **preapplication consultation** with City Planning and Development (CPD) staff, which is strongly encouraged (and sometimes required) under Section 88-505-02 of the Zoning & Development Code — this must be scheduled at least 48 hours before submitting any application; (b) confirm the zoning and what is permitted on the lot via CompassKC; (c) apply for your demolition permit through CPD/Development Services; then (d) submit construction plans for the rebuild. You can reach the CPD code questions line at (816) 513-1511 or codequestions@kcmo.org to schedule that first consultation — that conversation will map out your specific review routing.

**2. Contractors, plumbers, architects, and surveyors**

KCMO does not maintain a preferred or recommended vendor list. What the city *does* require is that all contractors working on permitted projects in Kansas City hold a valid **KCMO license** for their trade, issued under Chapter 18 of the Code of Ordinances. Each trade (general contractor, plumbing, electrical, etc.) must have a qualified, full-time supervisor holding a valid Kansas City certificate of qualification for that trade. Your General Contractor should already hold a Residential or Commercial Building Contractor license as applicable. Each sub-trade (plumbing, electrical, etc.) must pull their own sub-permit under the primary building permit. You can verify a contractor's KCMO license status through CompassKC.

**3. What is allowed for rebuild**

The specific use and development standards for 6931 Prospect Ave are determined by the property's zoning district, which you'll need to confirm on CompassKC (the zoning map is address-searchable). Once you have the zoning district designation, the applicable use table, setbacks, height limits, and lot coverage standards are found in Chapter 88 of the Zoning & Development Code. The preapplication consultation referenced above is the right venue to get a definitive answer on what can be built, as CPD staff can flag any overlay districts, nonconforming use issues, or site-specific requirements (floodplain, stream buffers, etc.) at the same time.

Resources:
- CompassKC (permits, zoning, licensing): https://compasskc.kcmo.org/EnerGov_Prod/SelfService#/home
- KCMO Information Bulletin Index: https://www.kcmo.gov/city-hall/departments/city-planning-development/information-bulletin-ib-index
- Chapter 88 Zoning & Development Code: https://library.municode.com/mo/kansas_city/codes/zoning_and_development_code

KCMO e-Check Permit Office


---

## [35] R3.3 Addition setback from property line
**Scores:** Correctness=9 | Completeness=10 | Faithfulness=10
**Reason:** The AI response precisely matches the expected guidance by emphasizing the importance of checking zoning codes, lot lines, and referencing specific KCMO permit procedures with accurate technical details.

### Inquiry
**Subject:** Home addition setback - R-6 zoned property

The owner of this property is considering adding on the east side of the home. The KCMO parcel viewer shows the yellow property line and the red lot line. Can we do an addition maintaining 8-foot setback from the yellow property line? Does the lot line come into play?

### Expected (Golden)
The parcel is zoned R-6. Use the zoning and development code to see lot and building standards. Using this and a sealed survey will give the design professional the appropriate dimensions.

### Generated
Great questions, and this is an important distinction that catches a lot of applicants off guard. Here's what you need to know:

**Which line controls the setback?**
Under the KCMO Zoning and Development Code, setbacks for principal buildings are always measured from the **lot line (the red line in the parcel viewer)**, not the parcel/property boundary line (the yellow line). The yellow parcel line shown in the viewer can reflect ownership boundaries or parcel data that may not match the platted lot line. The **platted lot line is the legal basis for setback measurement**.

**Does 8' work?**
That depends entirely on the base residential zoning district. The minimum side yard setback for a principal structure varies by R district — you'll need to confirm the zoning designation for this parcel to know the exact requirement. The specific per-district standards (e.g., R-7.5, R-6, R-80, etc.) are found in the lot and building standards tables of Chapter 88. We cannot confirm whether 8' is compliant without knowing the zoning district.

**What you need to do before proceeding:**
Look up the zoning designation in the KCMO parcel viewer, then cross-reference the applicable district's minimum interior side yard setback in Chapter 88. Also confirm whether the yellow and red lines are actually in different locations — if there's a gap between them, the addition would need to be measured from the red (lot) line, which may leave less buildable room than the owner assumes.

To get a definitive pre-application determination on the specific setback distance for this parcel, a zoning verification or pre-development inquiry through our Planning staff would be the appropriate next step.

KCMO e-Check Permit Office


---

## [36] R3.4 Infill lot stormwater and permit process
**Scores:** Correctness=9 | Completeness=10 | Faithfulness=10
**Reason:** The AI response provides comprehensive, detailed, and accurate information about KCMO permit requirements for single-family infill construction, directly addressing all aspects of the original inquiry with specific references to relevant information bulletins and city codes.

### Inquiry
**Subject:** Single-family construction on infill lots - stormwater and permit process

I am preparing for single-family construction on two vacant parcels: 2205 NE 39th Terrace and 3912 N Jackson Ave. Will a separate stormwater review be required? Can single-family infill homes be submitted directly for building permit through CompassKC? Are there additional code requirements specific to infill lots?

### Expected (Golden)
Review IB100 and IB171-RE for residential development details. If stormwater review is not mentioned in IB100 it should not be required for single-family home development.

### Generated
Here are answers to all three questions:

**1. Stormwater Review and Detention**

For a standard single-family infill home disturbing less than one acre, there is no separate stormwater detention review or engineered detention plan required. Stormwater drainage design information is a submittal item included as part of the standard building permit plans review process. If your grading or site work disturbs **one acre or more**, a separate Site Disturbance Permit is triggered under IB 110 Part C. Additionally, if either parcel has any regulatory floodplain or freeboard area on it, a separate Floodplain Development Permit (per IB 120 and Chapter 28) must be obtained before the building permit is issued — that would involve its own review. You should confirm floodplain status for both addresses via the CompassKC GIS or FEMA's Flood Map Service Center before submitting.

**2. Building Permit Submission Path**

For a new single-family home on a platted infill lot in a standard residential zoning district, no separate development plan or site plan approval is required prior to building permit submission — you submit directly through CompassKC. The building permit application itself includes a site plan/plot plan and a sealed land survey (required as of January 1, 2024 for all new construction per IB 100). Be sure to reference any prior BZA, CPC, or variance cases related to the parcels on your submittal. If either lot is in a Special Review District or has a pending rezoning, that would need to be resolved first, but for standard R-zoned platted lots that is not the typical path. Note that if you are a bona fide homeowner (not a contractor) building your own residence, you are also eligible for a scheduled Express Review appointment under IB 115.

**3. Common Infill Issues That Can Delay Approval**

The most frequent delay triggers on infill lots are: (a) **floodplain or stream buffer conflicts** — if either parcel is near a waterway, Section 88-415 stream buffer setbacks or a floodplain development permit requirement can add significant review time; (b) **sealed survey** — the staked sealed land survey is mandatory for new construction and must accompany the permit submittal, so have it ready before you apply; and (c) **zoning setback compliance** — your site plan must show all property line dimensions and confirm the proposed structure meets current yard setback requirements for the applicable zoning district, which on irregularly shaped or narrow infill lots sometimes requires a BZA variance. We'd recommend pulling the zoning district and FEMA flood map for both addresses on CompassKC before finalizing your designs.

Resources:
- IB 100 / IB 110 / IB 110-C / IB 115 / IB 120: https://www.kcmo.gov/city-hall/departments/city-planning-development/information-bulletin-ib-index
- CompassKC permit portal: https://compasskc.kcmo.org/EnerGov_Prod/SelfService#/home
- Chapter 28 Floodplain Management: https://library.municode.com/mo/kansas_city/codes/code_of_ordinances?nodeId=PTIICOOR_CH28FLMA
- Section 88-415 Stream Buffers: https://library.municode.com/mo/kansas_city/codes/zoning_and_development_code?nodeId=ZODECOKAMI_400_SERIESDEST_88-415STBU

KCMO e-Check Permit Office


---

## [37] R3.5 Exterior wall sheathing IRC requirements
**Scores:** Correctness=8 | Completeness=9 | Faithfulness=10
**Reason:** The AI response accurately addresses the IRC requirements, cites specific code sections, provides comprehensive context, and demonstrates knowledge consistent with KCMO permit procedures without introducing fabricated information.

### Inquiry
**Subject:** IRC requirements for exterior wall sheathing

I am requesting clarification regarding the International Residential Code requirements for exterior wall sheathing as adopted by Kansas City. Specifically, whether exterior walls are required to have a solid, stable, and nailable surface for proper installation of exterior wall coverings.

### Expected (Golden)
There is no code reference in the 2018 IRC for cardboard type material as wall sheathing. Please refer to 2018 IRC table R602.3(3) for wall sheathing requirements.

### Generated
Our knowledge base does not contain a KCMO-specific information bulletin or local amendment that directly addresses IRC Section R703 (exterior wall coverings) and the "solid, stable, and nailable surface" substrate requirement. However, here is what we can confirm based on the adopted code framework:

Kansas City adopts the **2018 International Residential Code (IRC)** as its base residential building code. **IRC Section R703.1** (General) is a standard provision of that code requiring that exterior wall coverings be applied over a solid, stable, and nailable surface — this requirement carries forward directly from the IRC as adopted, and no local amendment in our records removes or modifies it. Where wood framing is present, sheathing (e.g., structural wood panels, OSB, or similar approved materials) typically serves as that substrate, and where sheathing is absent, furring or other nailable backing must be provided per the applicable cladding manufacturer's installation instructions and IRC Table R703.

It's worth noting that related sheathing components — such as those near grade — are also subject to **IRC Section R317.1**, which requires preservative treatment for wood sheathing and framing on the exterior of a building with less than 6 inches of clearance from the ground.

If you are seeking a formal written determination or plan review confirmation on a specific project, that should be submitted through the standard plan review process so a plans examiner can evaluate the specific assembly proposed.

KCMO e-Check Permit Office


---

## [38] R4.1 Handrail installation permit requirement
**Scores:** Correctness=9 | Completeness=10 | Faithfulness=10
**Reason:** The AI response precisely matches the expected guidance, provides comprehensive details about commercial permitting requirements, and uses accurate KCMO-specific references and code citations.

### Inquiry
**Subject:** Handrail install requirements - 5300 Longview Rd apartment complex

I am bidding a handrail install for an apartment complex at 5300 Longview Rd Kansas City MO 64137. The property wants handrail around sidewalks and short stair areas leading to units. It was an old office building converted to apartments. What are my requirements for installing handrail? Do I need a permit? Is it considered commercial?

### Expected (Golden)
The city follows 2018 IRC Chapter 3 R311.7.8 Handrails. Drawings must comply with these guidelines. Please apply for the 'Miscellaneous Renovation to Commercial Building' permit.

### Generated
**Permit Requirement:** Yes, a permit is required for this work. Because the property is an apartment complex (a multi-family residential/commercial occupancy), the handrail and guardrail installation falls under commercial building code requirements — not the IRC (which applies to single-family and duplex homes). The fact that it was originally an office building and has been converted to apartments reinforces that it will be treated as a commercial project under the Kansas City Building & Rehabilitation Code (KCBRC).

**Is it a Commercial Install?** Yes. Multi-family apartment complexes are classified as commercial occupancies for permitting purposes in Kansas City. You will need to apply for a commercial building permit (typically a Misc. Renovation to Commercial Building permit) for this scope of work. Your contracting business must also hold a valid City of Kansas City business license per Chapter 18, KCBRC, Section 18-14.

**Technical Requirements:** For stairs, handrails are required on stairways with four or more risers. The handgrip portion must be no more than 2" and no less than 1¼" in cross-sectional dimension (or equivalent gripping surface), and handrails projecting from a wall must have a minimum 1½" clearance from the wall. For guardrails along walkways or raised surfaces more than 30" above grade, guards must be at least 36" in height and have intermediate rails that do not allow passage of a 4" sphere. Open sides of stairways with a total rise of more than 30" above grade require guards of at least 34" in height measured from the tread nosing. Since this is a commercial occupancy, the applicable standard will be the IBC/KCBRC rather than the IRC, so your inspector will verify compliance against those commercial-code dimensions — confirm the exact IBC guardrail/handrail dimensions with plans review staff when you submit.

**Next Steps for Permitting:** Submit plans to the City Planning & Development Department, 414 E. 12th Street, 5th Floor. Plans must show the scope and location of handrail/guardrail work. Permit fees are based on the total value of materials and labor for the project.

Resources:
- KCMO Information Bulletin Index: https://www.kcmo.gov/city-hall/departments/city-planning-development/information-bulletin-ib-index
- Information Bulletin 123 (Conditional/Partial Permits): https://www.kcmo.gov/city-hall/departments/city-planning-development/information-bulletin-ib-index

KCMO e-Check Permit Office


---

## [39] R4.2 Carport permit requirement
**Scores:** Correctness=9 | Completeness=10 | Faithfulness=10
**Reason:** The AI response precisely matches the expected response by identifying the permit requirement, referencing specific zoning codes, and providing comprehensive guidance on submission and regulatory compliance.

### Inquiry
**Subject:** Freestanding carport permit - 12x20 cedar pergola kit

We recently moved to Kansas City and bought a home. We would like to build a freestanding carport from a single car cedar pergola style kit from Home Depot. My plan is to put this 12x20 kit together at the backend of the driveway. Does this project require a permit?

### Expected (Golden)
A carport of that size (12x20 = 240 sqft) will require plans submitted for review and approval prior to the building permit — only carports under 200 sqft are exempt. Submit under 'Detached Residential Accessory Building' in Compass. Any carport must comply with zoning regulations in IB122.

### Generated
Yes, a permit is required. A 12' x 20' freestanding carport is classified as a detached accessory structure under the Kansas City Zoning and Development Code (§88-305), and any structure of this type requires a building permit before construction begins — regardless of whether it's a prefabricated kit or built on-site. You would apply for a **Residential Accessory Structure permit** (detached garage/carport) through the KCMO e-Check permitting portal.

Before or alongside permitting, there are zoning standards from §88-305-02 that your project must meet:

- The carport **cannot be placed in the front yard or street side yard** — it must be behind the principal building line, so the rear of your driveway placement sounds consistent with this.
- It must be set back **at least 1.5 feet from rear and interior side property lines**.
- It must be located **at least 10 feet from any other structure** on the lot.
- The **total combined footprint** of all detached accessory buildings cannot exceed **40% of the actual rear yard area**.
- Maximum height for this type of structure is **10 feet** (detached garages are allowed up to 16 feet — staff can confirm which category your carport/pergola kit falls under based on its design).

Also note per Information Bulletin IB122 that **driveways serving carports must be paved with asphalt or concrete** — gravel is not an accepted surface.

Since your handyman is not a licensed contractor, please be aware that trade work (e.g., any electrical additions) would require a separately licensed trades contractor and a sub-permit. The structural assembly of a prefab kit by an unlicensed handyman may be permissible, but confirm this with plan review staff when submitting.

Resources:
- KCMO e-Check Permits portal: https://www.kcmo.gov/city-hall/departments/city-planning-development/permits
- IB Index (find IB122 – Detached Garages & Storage Sheds): https://www.kcmo.gov/city-hall/departments/city-planning-development/information-bulletin-ib-index

KCMO e-Check Permit Office


---

## [40] R4.3 Revised plan submittal location
**Scores:** Correctness=10 | Completeness=10 | Faithfulness=10
**Reason:** The AI response fully matches the expected response, provides additional helpful context, and includes specific KCMO-relevant details about plan resubmittal procedures without inventing information.

### Inquiry
**Subject:** Revised plans for permit CPBR-2024-02015 - where to upload

I uploaded a revised set of plans for permit CPBR-2024-02015 last week. I attached it to the permit attachments as there was no way to add attachments to the plans section. I wasn't sure how long it generally took to review plan changes and wanted to make sure I uploaded it to the correct section. The plan number is CRBR-2024-21277 at 111 E 51st Terr.

### Expected (Golden)
Plans have been opened and new submittals allowed. Please submit the revised set of plans to the plan case, not the permit. Submitting through the permit won't make them visible or reviewable.

### Generated
Resubmittals need to be uploaded to the **plans case (CRBR-2024-21277) in CompassKC**, not to the permit record attachments. Documents added only to the permit attachments are not routed to plan reviewers and will not be picked up as part of the formal resubmittal process. You'll want to log into CompassKC, navigate to plan case CRBR-2024-21277, and upload the revised documents there under the resubmittal/documents section of that plans record.

There are also a few required resubmittal elements to be aware of: all resubmittals must include a signed letter from the Design Professional of Record in Charge (DPRC) that identifies the project name, address, and case number, and keys responses to each specific plan review comment. All revised sheets must have clouds around the changes made. Plans submitted **without** this letter will be failed without review and a resubmittal fee will be assessed. All resubmittal documents must be uploaded at one time, as the system closes to additional uploads until that review round is complete.

For current turnaround times by project type, the Plans Review webpage has up-to-date estimates. Staff can also confirm whether your attachment was noted on the permit record and whether any action is needed there — given the specifics of your case (permit CPBR-2024-02015 / plan CRBR-2024-21277 at 111 E 51st Terr), it would be worth reaching out to your assigned plans examiner directly to flag the situation.

Resources:
- https://www.kcmo.gov/city-hall/departments/city-planning-development/information-bulletin-ib-index
- https://www.kcmo.gov/city-hall/departments/city-planning-development/building-and-development-fee-schedule

KCMO e-Check Permit Office


---

## [41] R4.4 Plumbing permit before building permit approved
**Scores:** Correctness=-1 | Completeness=-1 | Faithfulness=-1
**Reason:** Expecting property name enclosed in double quotes: line 2 column 1 (char 2)

### Inquiry
**Subject:** Can plumber start utility work before building permit is issued

I am working on a container home project. Can the plumber start the water and sewer utility work while the logistics are worked out with the plans for the building? I would like to do this project in phases if possible.

### Expected (Golden)
The City Planning and Development Department will not issue plumbing permits until plans for a new home have been approved and a building permit is issued.

### Generated
The short answer is: no, the plumber cannot legally start water/sewer work without a permit in place, and a plumbing/utility permit for a new dwelling is tied to the building permit process. However, there is a formal mechanism to allow phased construction before full plan approval — it's called a **Partial or Conditional Building Permit**, governed by **Information Bulletin No. 123**.

Under IB123, once CPD has completed an initial plans review, you can request that a partial permit be issued to allow early-phase work (such as site utility rough-in) to proceed while remaining plan stipulations are still being resolved. This is explicitly "at owner's risk" — meaning there is no guarantee a Certificate of Occupancy will ultimately be issued, and if final approval cannot be obtained, you are responsible for returning the site to its prior condition. A CPD Special Inspections Preconstruction Meeting is also required before any partial permit can be issued — no exceptions.

The critical constraint for your project is that **you need to get plans submitted first**. CPD cannot begin plan review — and therefore cannot issue even a partial permit — without a plan submittal on file. For a container/shipping container home, this will be treated as alternative construction under Chapter 18, meaning the Building Official must find that the design is at least equivalent to code-prescribed methods in quality, strength, fire resistance, and safety. Your container company's engineering plans will be central to that determination.

The bottom line: get those preliminary plans submitted as soon as your container company has them ready, note in your cover letter that you are requesting a Partial Permit for utility work, and your assigned Plans Examiner will work with you on the specific scope and conditions.

**Resources:**
- IB123 (Partial/Conditional Permits): https://www.kcmo.gov/city-hall/departments/city-planning-development/information-bulletin-ib-index

KCMO e-Check Permit Office


---

## [42] R4.5 Express review process for resubmittal
**Scores:** Correctness=7 | Completeness=8 | Faithfulness=9
**Reason:** The AI response provides detailed, nuanced information about the resubmittal process with specific references to KCMO procedures, though it slightly overcomplicates the direct guidance from the expected response about contacting the original examiner and uploading documents.

### Inquiry
**Subject:** Express Review request for CRBR-2025-21590

I have an ongoing plan review under CRBR-2025-21590 for changes to a previously approved plan. It was not approved so I am gathering corrected documents to resubmit. I would like to request an Express Review. Do I first reach out to the original plan examiner or call 816-513-1500? Do I upload documents to CompassKC before or after calling?

### Expected (Golden)
Before scheduling an Express Review, a plan application must be made in CompassKC with files uploaded and a case number ready. Appointments for resubmittal reviews must be made with the original Plans Examiner. Please reach out to Claire Shupert at (816) 513-1503 or Claire.Shupert@kcmo.org.

### Generated
Here's what IB115 and the resubmittal process tell us for your situation on CRBR-2025-21590:

**On converting to Express Review mid-process:** IB115 states that eligibility for a scheduled Express Review is determined by CPD Plans Review staff based on the complexity of the review. Importantly, the bulletin describes Express Reviews primarily in the context of first-time reviews, and for residential projects specifically notes that "Express" must be entered as the first word in the description field at the time of application. Whether a mid-review conversion is possible for your commercial project is not explicitly addressed in IB115 — this is something you'll need to confirm directly with CPD Plans Review staff, as it's a discretionary determination on their end.

**On the resubmittal sequence (upload vs. contact first):** Per IB110-A, the DPRC is responsible for coordinating and uploading all resubmittal documents at one time through CompassKC — the system closes to additional resubmittal until that round is complete. The standard resubmittal workflow is to upload everything together in CompassKC. If you are also requesting an Express Review appointment, you would contact CPD Plans Review staff (not necessarily the individual examiner) to schedule that *before or in coordination with* your upload, since the Express Review is a scheduled, in-person session rather than a standard queue review. Contacting the plans examiner directly (Claire Shupert) is encouraged for *clarifying comment requirements*, but the formal scheduling of an Express Review goes through the Plans Review scheduling process.

**On the cover letter and documents:** Your resubmittal package must include a response-to-comments cover letter, and all revised sheets must have clouds around the revisions. Plans submitted without this letter will be failed without review and a resubmittal fee will be assessed.

Given the mid-review Express conversion question, I'd recommend reaching out to CPD Plans Review staff to confirm eligibility and get the Express session scheduled before uploading your resubmittal, so the two actions can be coordinated properly.

KCMO e-Check Permit Office


---

## [43] R5.1 Open permits and code violations records request
**Scores:** Correctness=10 | Completeness=10 | Faithfulness=10
**Reason:** The AI response perfectly matches the expected guidance by directing the requester to submit a Sunshine Law request and highlighting the CompassKC Navigator as a self-service option for finding property records.

### Inquiry
**Subject:** Records request - open permits and violations at 5925 Crescent Avenue

For the property at 5925 Crescent Avenue, Kansas City, Missouri 64133, please provide copies of any open or outstanding code violations and associated invoices, and copies of any open, expired, or outstanding building permits and building code violations.

### Expected (Golden)
Submit a records request through the City's Sunshine Law Request online portal. You can also find documents yourself on kcmo.gov via CompassKC Navigator > Search Public Records — enter the address and search.

### Generated
Thank you for your inquiry regarding 5925 Crescent Avenue, Kansas City, MO 64133. This type of request — for copies of open/outstanding code violations (nuisance, tall grass, junk, etc.), associated invoices, and open/expired/outstanding building permits with corresponding invoices tied to a specific property — is a **public records request** and cannot be fulfilled through the e-Check permit inbox.

To obtain these records, you will need to submit a formal **Missouri Sunshine Law / Public Records Request** directly to the City. Property-specific violation and permit histories are maintained across multiple divisions (Neighborhood Preservation Division for nuisance/property maintenance violations, and the CPD Permits Division for building permits), and the records request process ensures all responsive documents are compiled and provided to you properly.

You can submit your public records request through the City's online portal at **kcmo.gov/sunshine** or by contacting the City Clerk's office. For building permit history specifically, you can also search open and issued permits yourself at no cost through the **CompassKC** self-service portal at [compasskc.kcmo.org](https://compasskc.kcmo.org/EnerGov_Prod/SelfService#/home), which allows public access to permit records by address.

Resources:
- CompassKC Permit Search: https://compasskc.kcmo.org/EnerGov_Prod/SelfService#/home
- KCMO Sunshine Law Records Requests: https://www.kcmo.gov/city-hall/departments/city-clerk/sunshine-requests

KCMO e-Check Permit Office


---

## [44] R5.2 Tenant complaint about landlord
**Scores:** Correctness=7 | Completeness=8 | Faithfulness=9
**Reason:** The AI response correctly redirects the tenant to the appropriate city resources (KC311, Neighborhood Services) while providing detailed, actionable guidance, though slightly more verbose than the expected terse response.

### Inquiry
**Subject:** Rental property complaint - 3011 E 36th Street

I have problems with my landlord at 3011 E 36th Street KCMO. A microwave including the cabinet fell on me and it took her 3 weeks to come out. I believe I have chipping paint. There are a variety of problems she never takes seriously.

### Expected (Golden)
This inbox does not field complaints or tenant-landlord disputes. It is for development process inquiries only. It may be worth reaching out to the Housing Department as they have resources to assist tenants.

### Generated
Your concerns about unsafe conditions at 3011 E 36th Street — the fallen cabinet, chipping paint, and general neglect — fall under **property maintenance and housing code enforcement**, not the City Planning and Development permit office. You'll want to contact the **KCMO Neighborhood Services / Codes Enforcement Division**, which handles landlord maintenance violations, habitability complaints, and unsafe housing conditions. They can dispatch a housing inspector to your address to document violations and compel your landlord to make repairs.

To report these issues, file a complaint through the **KC311 system**, which is the city's official intake for code enforcement complaints. You can do so online at **kcmo.gov/311**, via the KC311 mobile app, or by calling **3-1-1** (816-513-1313 from outside city limits). When you file, specifically mention: the unsecured/fallen cabinet, chipping paint (potential lead hazard, especially important in older homes), and any other unsafe conditions. Reference your address: **3011 E 36th Street, KCMO**.

Regarding the landlord entering without notice, that is a tenant rights matter governed by Missouri landlord-tenant law — the Missouri Attorney General's Office or a local legal aid organization such as **Legal Aid of Western Missouri** can advise you on your rights there, as that falls outside our department's jurisdiction.

Resources:
- KC311 Online: https://www.kcmo.gov/city-hall/departments/311-kcmo

KCMO e-Check Permit Office


---

## [45] R5.3 Pig permit for pet pig
**Scores:** Correctness=8 | Completeness=9 | Faithfulness=10
**Reason:** The AI response provides accurate guidance by directing the inquirer to Animal Services, references relevant city codes, and correctly indicates no specific permit is needed while offering comprehensive contact information.

### Inquiry
**Subject:** How do I apply for a pig permit

How do I apply for a pig permit? She's a kunekune pig that's a family pet. She plays fetch and plays.

### Expected (Golden)
A permit is not required for the keeping of domesticated swine, but adherence to Sec. 14-12 of the municipal code is required.

### Generated
The knowledge base for the City Planning and Development Department does not contain information about pig or swine pet permits — that type of permit falls outside our jurisdiction. Keeping a pig as a pet in Kansas City, MO is regulated under the **City's animal control and health ordinances**, not through the CPD Permits Division.

For a kunekune pig (a miniature/pet breed), you'll want to contact **Kansas City Animal Services**, as they handle permits for non-traditional pets and can tell you whether your specific pig qualifies as a permitted pet animal under the City's ordinances, any size/weight restrictions, and what documentation is required. You should also check **KCMO Code of Ordinances Chapter 34 (Health and Sanitation)**, which covers animal-related regulations.

**Kansas City Animal Services**
4400 Raytown Road, Kansas City, MO 64129
Phone: (816) 513-9821
Website: https://www.kcmo.gov/city-hall/departments/kansas-city-animal-services

KCMO e-Check Permit Office


---

## [46] R5.4 RV parking rules on residential property
**Scores:** Correctness=7 | Completeness=8 | Faithfulness=9
**Reason:** The AI response provides substantive guidance on RV parking rules, references specific code sections, offers clear placement guidelines, and recommends further verification, which closely matches the expected approach while being cautious about absolute confirmation.

### Inquiry
**Subject:** RV parking rules - 3023-3025 Cleveland Ave

I have recently purchased 3023-3025 Cleveland Ave and wanted to confirm RV rules. I understand I can park up to 3 RVs on my property if they are set behind the main house and need to reside on a concrete pad. Can you confirm this understanding and any other placement guidelines?

### Expected (Golden)
That appears to align with the code. Please double check by looking over 48-35 and 48-41 of the code of ordinances.

### Generated
The knowledge base references section 88-420-12 (Vehicular Use Areas in Residential Districts) as the governing section for RV/trailer/boat parking in residential zones, but the detailed text of that section did not return in the retrieved results. This means I cannot confirm or deny the specific details of your understanding — the quantity of 3 RVs, the concrete pad requirement, and the "behind the main house" rule — directly from the retrieved content.

What I can confirm from the Zoning and Development Code (Chapter 88) is the following general placement framework that would apply to any vehicle or accessory use in a residential district:

- Accessory structures and vehicles may **not** be parked or stored in the **front yard or street-side yard** — they must not be closer to the street than the principal building (Code §88-305-02-B.1).
- Any storage area must maintain a setback of at least **1.5 feet from rear property lines** and **1.5 feet from interior side property lines** (§88-305-02-B.2–3).
- The specific rules on RV quantity, required surface material (concrete vs. gravel), and screening are governed by **§88-420-12 (Vehicular Use Areas in Residential Districts)**, which staff will need to pull the full text of to confirm your understanding on those specific points.

To get a definitive answer on the 3-RV limit and the concrete pad requirement as it applies to your specific parcels at 3023/3025 Cleveland Ave, I'd recommend submitting a zoning interpretation request or visiting our Development Services counter so staff can review §88-420-12 in full against your property's zoning district.

Resources:
- KCMO Zoning & Development Code Chapter 88: https://library.municode.com/mo/kansas_city/codes/zoning_and_development_code

KCMO e-Check Permit Office


---

## [47] R5.5 Boarding up vacant building
**Scores:** Correctness=8 | Completeness=9 | Faithfulness=9
**Reason:** The AI response provides comprehensive, detailed guidance that closely matches the expected response while adding valuable additional context about securing a vacant building, with only minor elaboration beyond the core guidance.

### Inquiry
**Subject:** Preventing vandalism to vacant building - 6515 Independence Ave

We have recently temporarily closed down the property at 6515 Independence Avenue 64125 to conduct a comprehensive inspection. We want to know what we need to do to prevent vandalism to the vacant building. We are concerned about theft and people entering and starting a fire.

### Expected (Golden)
No permit is needed to board up a vacant building. Contact a board-up service that will secure all exterior openings using plywood to cover broken windows, doors, or other openings.

### Generated
The knowledge base does not contain a specific KCMO vacant building security ordinance or boarding standards document in its current indexed content. However, based on what the code references and standard KCMO practice, here is the most complete and accurate guidance I can provide:

---

The City's **Property Maintenance Code (Chapter 56)** governs the condition of vacant buildings, and the primary obligation on owners is to keep the structure **secured against unauthorized entry** at all times. This means all doors, windows, and other openings must be locked, latched, or — where locks are not feasible — boarded so that no opening allows entry. Broken or missing glazing must be replaced or covered. Because the Baha'i Center at 6515 Independence Ave is a commercial/assembly-use building, these requirements fall under the non-residential provisions of Chapter 56.

Practically, the steps you should take immediately are:

- **Ensure all exterior doors have functioning locks** and are locked whenever the building is unattended. Deadbolts or padlocks on any secondary/utility entry points are advisable.
- **Board or secure any broken windows or compromised openings.** If plywood boarding is used, it should be fitted flush and fastened so it cannot be easily removed from the exterior.
- **Remove any attractive nuisance items** (scrap materials, stored fuel, combustibles) that could accelerate a fire if someone gains entry.
- **Keep the exterior well-lit** and the grounds clear of debris, which reduces the appeal to trespassers.

Because the building is being temporarily closed (not demolished or indefinitely abandoned), you are not necessarily required to file a formal vacant building registration at this stage — but if the closure extends beyond a few months, staff may flag it for a compliance review under Chapter 56. It would be prudent to notify our Neighborhood Services / Code Enforcement division proactively so the property is on record as temporarily closed by the owner, which helps avoid enforcement notices being issued.

For fire risk specifically, the Kansas City Fire Department's Fire Prevention Bureau can conduct a courtesy inspection and advise on any fire-related hazards inside. That is separate from anything our department handles.

This response covers what our knowledge base and code references support. For a definitive confirmation on whether a formal vacant building registration is currently required for your specific closure timeline and use, please confirm directly with our Neighborhood Services staff, as that determination can be fact-specific.

KCMO e-Check Permit Office


---