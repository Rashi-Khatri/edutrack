import asyncio
import os
import sys
from datetime import date, timedelta
from decimal import Decimal

# Ensure project root is in sys.path
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

from sqlalchemy import select
from app.config import settings
from app.core.security import hash_password
from app.database import Base, async_session_maker, engine
from app.models.academic import Class, Subject
from app.models.attendance import Attendance, AttendanceStatus
from app.models.chapter_test import ChapterTest
from app.models.mark import Mark
from app.models.notice import Notice
from app.models.fee import FeeRecord
from app.models.student import Student
from app.models.tenant import Tenant
from app.models.user import User, UserRole


async def seed():
    print("=" * 65)
    print("🚀 Seeding EduTrack Database with Demo Institute & Multi-Role Users...")
    print(f"📦 Target Database: {settings.DATABASE_URL}")
    print("=" * 65)

    # 1. Recreate tables with latest schema
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)

    async with async_session_maker() as db:

        # 3. Create Tenant
        tenant = Tenant(
            institute_name="Apex Institute of Science & Technology",
            subdomain="apex",
            logo_url="https://images.unsplash.com/photo-1546410531-bb4caa6b424d?w=300",
            address="102 Knowledge Park, Ring Road, Surat, Gujarat - 395007",
            is_active=True,
        )
        db.add(tenant)
        await db.flush()
        print(f"✅ Created Tenant: '{tenant.institute_name}' (subdomain: '{tenant.subdomain}')")

        # 4. Create 1 Admin User
        admin_user = User(
            tenant_id=tenant.id,
            email="admin@apex.edu",
            hashed_password=hash_password("Admin@123"),
            full_name="Dr. Arthur Pendelton (Admin)",
            role=UserRole.ADMIN,
            is_active=True,
        )
        db.add(admin_user)

        # 5. Create Teacher Users with Contact Number & Residential Address
        teacher_user = User(
            tenant_id=tenant.id,
            email="teacher@apex.edu",
            hashed_password=hash_password("Teacher@123"),
            full_name="Prof. Sarah Jenkins",
            role=UserRole.TEACHER,
            contact_number="+91 98765 43210",
            residential_address="12, Green Park Avenue, Surat",
            is_active=True,
        )
        teacher_user2 = User(
            tenant_id=tenant.id,
            email="alan.turing@apex.edu",
            hashed_password=hash_password("Teacher@123"),
            full_name="Prof. Alan Turing",
            role=UserRole.TEACHER,
            contact_number="+91 98111 22334",
            residential_address="44 Innovation Hub, Cambridge Road, Bangalore",
            is_active=True,
        )
        db.add_all([teacher_user, teacher_user2])
        await db.flush()
        print(f"✅ Created Admin: '{admin_user.email}'")
        print(f"✅ Created Faculty: '{teacher_user.email}' (Prof. Sarah Jenkins) & '{teacher_user2.email}'")

        # 6. Create Classes (Multiple Sections: Grade 10-A, Grade 10-B, Grade 9-A, Grade 9-B)
        grade10_a = Class(
            tenant_id=tenant.id,
            name="Grade 10",
            section="A",
            academic_year="2026-2027",
        )
        grade10_b = Class(
            tenant_id=tenant.id,
            name="Grade 10",
            section="B",
            academic_year="2026-2027",
        )
        grade9_a = Class(
            tenant_id=tenant.id,
            name="Grade 9",
            section="A",
            academic_year="2026-2027",
        )
        grade9_b = Class(
            tenant_id=tenant.id,
            name="Grade 9",
            section="B",
            academic_year="2026-2027",
        )
        db.add_all([grade10_a, grade10_b, grade9_a, grade9_b])
        await db.flush()
        print(f"✅ Created Classes: Grade 10-A, Grade 10-B, Grade 9-A, Grade 9-B")

        # 7. Create Subjects
        math = Subject(tenant_id=tenant.id, class_id=grade10_a.id, name="Mathematics", code="MATH-10A")
        physics = Subject(tenant_id=tenant.id, class_id=grade10_a.id, name="Physics", code="PHYS-10A")
        cs = Subject(tenant_id=tenant.id, class_id=grade10_a.id, name="Computer Science", code="CS-10A")
        math_10b = Subject(tenant_id=tenant.id, class_id=grade10_b.id, name="Mathematics", code="MATH-10B")
        math_9a = Subject(tenant_id=tenant.id, class_id=grade9_a.id, name="Mathematics", code="MATH-9A")
        math_9b = Subject(tenant_id=tenant.id, class_id=grade9_b.id, name="Mathematics", code="MATH-9B")
        db.add_all([math, physics, cs, math_10b, math_9a, math_9b])
        await db.flush()
        print("✅ Created Subjects: Mathematics, Physics, Computer Science across sections")

        # 8. Create 6 Students with User Logins & Separate Father/Mother Contact Fields
        # Student 1: Alice Walker (Female, Grade 10-A)
        alice_user = User(
            tenant_id=tenant.id,
            email="student1@apex.edu",
            hashed_password=hash_password("Student@123"),
            full_name="Alice Walker",
            role=UserRole.STUDENT,
            is_active=True,
        )
        db.add(alice_user)
        await db.flush()

        alice_student = Student(
            tenant_id=tenant.id,
            user_id=alice_user.id,
            class_id=grade10_a.id,
            admission_number="APX-2026-001",
            roll_number="101",
            admission_date=date(2026, 1, 10),
            date_of_birth=date(2010, 5, 14),
            gender="Female",
            father_name="Robert Walker",
            father_contact="+1-555-0101",
            mother_name="Sarah Walker",
            mother_contact="+1-555-0111",
            address="42 Elm Street, Springfield",
            enrollment_date=date(2026, 1, 10),
        )
        db.add(alice_student)

        # Student 2: Bob Miller (Male, Grade 10-A)
        bob_user = User(
            tenant_id=tenant.id,
            email="student2@apex.edu",
            hashed_password=hash_password("Student@123"),
            full_name="Bob Miller",
            role=UserRole.STUDENT,
            is_active=True,
        )
        db.add(bob_user)
        await db.flush()

        bob_student = Student(
            tenant_id=tenant.id,
            user_id=bob_user.id,
            class_id=grade10_a.id,
            admission_number="APX-2026-002",
            roll_number="102",
            admission_date=date(2026, 1, 10),
            date_of_birth=date(2010, 8, 22),
            gender="Male",
            father_name="David Miller",
            father_contact="+1-555-0102",
            mother_name="Grace Miller",
            mother_contact="+1-555-0112",
            address="87 Maple Avenue, Springfield",
            enrollment_date=date(2026, 1, 10),
        )
        db.add(bob_student)

        # Student 3: Charlie Parker (Male, Grade 10-B)
        charlie_user = User(
            tenant_id=tenant.id,
            email="charlie@apex.edu",
            hashed_password=hash_password("Student@123"),
            full_name="Charlie Parker",
            role=UserRole.STUDENT,
            is_active=True,
        )
        db.add(charlie_user)
        await db.flush()
        charlie_student = Student(
            tenant_id=tenant.id,
            user_id=charlie_user.id,
            class_id=grade10_b.id,
            admission_number="APX-2026-003",
            roll_number="101",
            admission_date=date(2026, 1, 10),
            date_of_birth=date(2010, 3, 11),
            gender="Male",
            father_name="George Parker",
            father_contact="+1-555-0103",
            mother_name="Linda Parker",
            mother_contact="+1-555-0113",
            address="15 Oak Street",
            enrollment_date=date(2026, 1, 10),
        )
        db.add(charlie_student)

        # Student 4: Diana Prince (Female, Grade 10-B)
        diana_user = User(
            tenant_id=tenant.id,
            email="diana@apex.edu",
            hashed_password=hash_password("Student@123"),
            full_name="Diana Prince",
            role=UserRole.STUDENT,
            is_active=True,
        )
        db.add(diana_user)
        await db.flush()
        diana_student = Student(
            tenant_id=tenant.id,
            user_id=diana_user.id,
            class_id=grade10_b.id,
            admission_number="APX-2026-004",
            roll_number="102",
            admission_date=date(2026, 1, 10),
            date_of_birth=date(2010, 11, 5),
            gender="Female",
            father_name="Zeus Olympus",
            father_contact="+1-555-0104",
            mother_name="Hippolyta Prince",
            mother_contact="+1-555-0114",
            address="22 Themyscira Way",
            enrollment_date=date(2026, 1, 10),
        )
        db.add(diana_student)

        # Student 5: Ethan Hunt (Male, Grade 9-A)
        ethan_user = User(
            tenant_id=tenant.id,
            email="ethan@apex.edu",
            hashed_password=hash_password("Student@123"),
            full_name="Ethan Hunt",
            role=UserRole.STUDENT,
            is_active=True,
        )
        db.add(ethan_user)
        await db.flush()
        ethan_student = Student(
            tenant_id=tenant.id,
            user_id=ethan_user.id,
            class_id=grade9_a.id,
            admission_number="APX-2026-005",
            roll_number="101",
            admission_date=date(2026, 1, 10),
            date_of_birth=date(2011, 4, 18),
            gender="Male",
            father_name="Alexander Hunt",
            father_contact="+1-555-0105",
            mother_name="Claire Hunt",
            mother_contact="+1-555-0115",
            address="99 Langley Court",
            enrollment_date=date(2026, 1, 10),
        )
        db.add(ethan_student)

        # Student 6: Fiona Gallagher (Female, Grade 9-B)
        fiona_user = User(
            tenant_id=tenant.id,
            email="fiona@apex.edu",
            hashed_password=hash_password("Student@123"),
            full_name="Fiona Gallagher",
            role=UserRole.STUDENT,
            is_active=True,
        )
        db.add(fiona_user)
        await db.flush()
        fiona_student = Student(
            tenant_id=tenant.id,
            user_id=fiona_user.id,
            class_id=grade9_b.id,
            admission_number="APX-2026-006",
            roll_number="101",
            admission_date=date(2026, 1, 10),
            date_of_birth=date(2011, 9, 2),
            gender="Female",
            father_name="Frank Gallagher",
            father_contact="+1-555-0106",
            mother_name="Monica Gallagher",
            mother_contact="+1-555-0116",
            address="2119 Wallace St",
            enrollment_date=date(2026, 1, 10),
        )
        db.add(fiona_student)
        await db.flush()
        print("✅ Created 6 Students (3 Male, 3 Female across Grade 10-A, 10-B, 9-A, 9-B with Father & Mother records)")

        # 9. Create Chapter Tests
        test_math_ch1 = ChapterTest(
            tenant_id=tenant.id,
            class_id=grade10_a.id,
            subject_id=math.id,
            created_by_teacher_id=teacher_user.id,
            title="Unit Test 1: Real Numbers & Polynomials",
            chapters_covered="Ch 1, Ch 2",
            chapter_number=1,
            max_marks=Decimal("100.00"),
            test_date=date(2026, 2, 1),
        )
        test_math_ch2 = ChapterTest(
            tenant_id=tenant.id,
            class_id=grade10_a.id,
            subject_id=math.id,
            created_by_teacher_id=teacher_user.id,
            title="Chapter 3 Assessment: Linear Equations",
            chapters_covered="Ch 3",
            chapter_number=3,
            max_marks=Decimal("100.00"),
            test_date=date(2026, 2, 15),
        )
        test_math_ch3 = ChapterTest(
            tenant_id=tenant.id,
            class_id=grade10_a.id,
            subject_id=math.id,
            created_by_teacher_id=teacher_user.id,
            title="Combined Test: Quadratic Equations & AP",
            chapters_covered="Ch 4, Ch 5",
            chapter_number=4,
            max_marks=Decimal("100.00"),
            test_date=date(2026, 3, 1),
        )
        test_phys_ch1 = ChapterTest(
            tenant_id=tenant.id,
            class_id=grade10_a.id,
            subject_id=physics.id,
            created_by_teacher_id=teacher_user.id,
            title="Unit Test 1: Kinematics & Vectors",
            chapters_covered="Ch 1, Ch 2",
            chapter_number=1,
            max_marks=Decimal("100.00"),
            test_date=date(2026, 2, 8),
        )
        test_phys_ch2 = ChapterTest(
            tenant_id=tenant.id,
            class_id=grade10_a.id,
            subject_id=physics.id,
            created_by_teacher_id=teacher_user.id,
            title="Chapter 3 Test: Laws of Force & Friction",
            chapters_covered="Ch 3",
            chapter_number=3,
            max_marks=Decimal("100.00"),
            test_date=date(2026, 2, 22),
        )
        db.add_all([test_math_ch1, test_math_ch2, test_math_ch3, test_phys_ch1, test_phys_ch2])
        await db.flush()
        print("✅ Created 5 Chapter Tests (Math Ch1-Ch3, Physics Ch1-Ch2)")

        # 10. Record Marks (Demonstrating Upward Improvement Trend for Alice!)
        marks_list = [
            # Alice: Math progression 72% -> 82% -> 94% (Clear Upward Trend!)
            Mark(tenant_id=tenant.id, test_id=test_math_ch1.id, student_id=alice_student.id, marks_obtained=Decimal("72.00"), remarks="Good start, needs practice in algebra", recorded_by_teacher_id=teacher_user.id),
            Mark(tenant_id=tenant.id, test_id=test_math_ch2.id, student_id=alice_student.id, marks_obtained=Decimal("82.00"), remarks="Great improvement in quadratics", recorded_by_teacher_id=teacher_user.id),
            Mark(tenant_id=tenant.id, test_id=test_math_ch3.id, student_id=alice_student.id, marks_obtained=Decimal("94.00"), remarks="Outstanding mastery of AP series", recorded_by_teacher_id=teacher_user.id),
            # Alice: Physics progression 85% -> 91%
            Mark(tenant_id=tenant.id, test_id=test_phys_ch1.id, student_id=alice_student.id, marks_obtained=Decimal("85.00"), remarks="Solid theoretical concepts", recorded_by_teacher_id=teacher_user.id),
            Mark(tenant_id=tenant.id, test_id=test_phys_ch2.id, student_id=alice_student.id, marks_obtained=Decimal("91.00"), remarks="Excellent problem solving", recorded_by_teacher_id=teacher_user.id),

            # Bob: Math scores 88% -> 84% -> 86% (Stable)
            Mark(tenant_id=tenant.id, test_id=test_math_ch1.id, student_id=bob_student.id, marks_obtained=Decimal("88.00"), remarks="Very good work", recorded_by_teacher_id=teacher_user.id),
            Mark(tenant_id=tenant.id, test_id=test_math_ch2.id, student_id=bob_student.id, marks_obtained=Decimal("84.00"), remarks="Minor calculation slips", recorded_by_teacher_id=teacher_user.id),
            Mark(tenant_id=tenant.id, test_id=test_math_ch3.id, student_id=bob_student.id, marks_obtained=Decimal("86.00"), remarks="Consistent performance", recorded_by_teacher_id=teacher_user.id),
            # Bob: Physics scores 78% -> 80%
            Mark(tenant_id=tenant.id, test_id=test_phys_ch1.id, student_id=bob_student.id, marks_obtained=Decimal("78.00"), remarks="Review vector equations", recorded_by_teacher_id=teacher_user.id),
            Mark(tenant_id=tenant.id, test_id=test_phys_ch2.id, student_id=bob_student.id, marks_obtained=Decimal("80.00"), remarks="Improved Free Body Diagrams", recorded_by_teacher_id=teacher_user.id),
        ]
        db.add_all(marks_list)
        print("✅ Recorded Chapter Test Marks (showing Alice's upward trajectory from 72% to 94%)")

        # 11. Record Attendance (Past 10 School Days for All Students)
        today = date.today()
        school_days = []
        chk = today
        while len(school_days) < 10:
            if chk.weekday() < 5:  # Monday to Friday
                school_days.append(chk)
            chk -= timedelta(days=1)
        school_days.reverse()  # Chronological order

        all_student_roster = [
            (alice_student, grade10_a, [3]),     # Alice: Late on day 3
            (bob_student, grade10_a, [2]),       # Bob: Absent on day 2
            (charlie_student, grade10_b, []),    # Charlie: 100% Present
            (diana_student, grade10_b, [6]),     # Diana: Absent on day 6
            (ethan_student, grade9_a, [4]),      # Ethan: Absent on day 4
            (fiona_student, grade9_b, [8]),      # Fiona: Absent on day 8
        ]

        for s_idx, curr_day in enumerate(school_days):
            for st, cl, absent_indices in all_student_roster:
                if s_idx in absent_indices:
                    st_status = AttendanceStatus.ABSENT
                    st_remark = "Medical / family leave"
                else:
                    st_status = AttendanceStatus.PRESENT
                    st_remark = None

                db.add(
                    Attendance(
                        tenant_id=tenant.id,
                        student_id=st.id,
                        class_id=cl.id,
                        date=curr_day,
                        status=st_status,
                        remarks=st_remark,
                        marked_by_user_id=teacher_user.id,
                    )
                )

        print("✅ Recorded Attendance for all 6 students across Grade 10-A, 10-B, 9-A, 9-B for the past 10 school days")

        # 10. Seed Demo Institutional Notices & Announcements
        demo_notices = [
            Notice(
                tenant_id=tenant.id,
                title="Term 1 Chapter Examination Schedules Announced",
                content="All Grade 9 and 10 students must review the chapter assessment syllabus for Mathematics, Physics, and Chemistry. Practical sessions and laboratory evaluations will commence this Friday. Please contact your subject teacher for queries.",
                category="Exams",
                is_important=True,
                created_by_name="Dr. Arthur Pendelton (Admin)",
            ),
            Notice(
                tenant_id=tenant.id,
                title="Annual Science Fair & Robotics Exhibition",
                content="Submissions for interactive science projects, IoT prototypes, and automated robotic displays are now open through faculty coordinators. Shortlisted models will represent Apex Institute at the state level championship.",
                category="Events",
                is_important=False,
                created_by_name="Prof. Sarah Jenkins",
            ),
            Notice(
                tenant_id=tenant.id,
                title="Parent-Teacher Conference (Term Evaluation)",
                content="Individual student grade reports, attendance progression, and chapter test improvement trajectories will be discussed with parents between 9:00 AM and 2:00 PM in the institute auditorium. Attendance is highly encouraged.",
                category="Academics",
                is_important=True,
                created_by_name="Dr. Arthur Pendelton (Admin)",
            ),
            Notice(
                tenant_id=tenant.id,
                title="Campus Sports Week & Inter-House Tournaments",
                content="Annual sports week registrations are now open for football, basketball, athletics, and chess. Interested students should submit team rosters to the sports department before March 10.",
                category="General",
                is_important=False,
                created_by_name="Prof. Sarah Jenkins",
            ),
        ]
        db.add_all(demo_notices)
        print("✅ Seeded 4 Demo Notices & Announcements (Exams, Events, Academics, General)")

        # 11. Seed Demo Fee Records for Apex Students across months
        demo_fees = [
            # January (All Paid)
            FeeRecord(tenant_id=tenant.id, student_id=alice_student.id, session="2026-2027", due_date=date(2026, 1, 10), paid_date=date(2026, 1, 8), tuition_fee=Decimal("4500.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("5000.00"), status="Paid", receipt_no="APX/26-27/0001", payment_mode="Online Payment", reference_no="TXN-98214490", reference_date=date(2026, 1, 8), remarks="Term 1 fee installment"),
            FeeRecord(tenant_id=tenant.id, student_id=bob_student.id, session="2026-2027", due_date=date(2026, 1, 10), paid_date=date(2026, 1, 10), tuition_fee=Decimal("4500.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("5000.00"), status="Paid", receipt_no="APX/26-27/0002", payment_mode="Bank Transfer", reference_no="UTR-HDFC-88219", reference_date=date(2026, 1, 10), remarks="Direct wire transfer"),
            FeeRecord(tenant_id=tenant.id, student_id=charlie_student.id, session="2026-2027", due_date=date(2026, 1, 10), paid_date=date(2026, 1, 12), tuition_fee=Decimal("4000.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("4500.00"), status="Paid", receipt_no="APX/26-27/0003", payment_mode="Cash", reference_no="REC-CSH-1042", reference_date=date(2026, 1, 12), remarks="Received at cashier desk"),
            FeeRecord(tenant_id=tenant.id, student_id=diana_student.id, session="2026-2027", due_date=date(2026, 1, 10), paid_date=date(2026, 1, 9), tuition_fee=Decimal("4000.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("4500.00"), status="Paid", receipt_no="APX/26-27/0004", payment_mode="UPI", reference_no="UPI-829103948", reference_date=date(2026, 1, 9), remarks="Card payment processed"),
            FeeRecord(tenant_id=tenant.id, student_id=ethan_student.id, session="2026-2027", due_date=date(2026, 1, 10), paid_date=date(2026, 1, 14), tuition_fee=Decimal("3500.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("4000.00"), status="Paid", receipt_no="APX/26-27/0005", payment_mode="Cheque/DD", reference_no="CHQ-401920", reference_date=date(2026, 1, 14), remarks="Cheque #40192 cleared"),
            FeeRecord(tenant_id=tenant.id, student_id=fiona_student.id, session="2026-2027", due_date=date(2026, 1, 10), paid_date=date(2026, 1, 8), tuition_fee=Decimal("3500.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("4000.00"), status="Paid", receipt_no="APX/26-27/0006", payment_mode="Online Payment", reference_no="TXN-39182049", reference_date=date(2026, 1, 8)),

            # February (All Paid)
            FeeRecord(tenant_id=tenant.id, student_id=alice_student.id, session="2026-2027", due_date=date(2026, 2, 10), paid_date=date(2026, 2, 6), tuition_fee=Decimal("4500.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("5000.00"), status="Paid", receipt_no="APX/26-27/0007", payment_mode="Online Payment", reference_no="TXN-49102840", reference_date=date(2026, 2, 6)),
            FeeRecord(tenant_id=tenant.id, student_id=bob_student.id, session="2026-2027", due_date=date(2026, 2, 10), paid_date=date(2026, 2, 9), tuition_fee=Decimal("4500.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("5000.00"), status="Paid", receipt_no="APX/26-27/0008", payment_mode="Bank Transfer", reference_no="UTR-ICICI-99214", reference_date=date(2026, 2, 9)),
            FeeRecord(tenant_id=tenant.id, student_id=charlie_student.id, session="2026-2027", due_date=date(2026, 2, 10), paid_date=date(2026, 2, 10), tuition_fee=Decimal("4000.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("4500.00"), status="Paid", receipt_no="APX/26-27/0009", payment_mode="Cash", reference_no="REC-CSH-2081", reference_date=date(2026, 2, 10)),
            FeeRecord(tenant_id=tenant.id, student_id=diana_student.id, session="2026-2027", due_date=date(2026, 2, 10), paid_date=date(2026, 2, 8), tuition_fee=Decimal("4000.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("4500.00"), status="Paid", receipt_no="APX/26-27/0010", payment_mode="UPI", reference_no="UPI-771920384", reference_date=date(2026, 2, 8)),
            FeeRecord(tenant_id=tenant.id, student_id=ethan_student.id, session="2026-2027", due_date=date(2026, 2, 10), paid_date=date(2026, 2, 11), tuition_fee=Decimal("3500.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("4000.00"), status="Paid", receipt_no="APX/26-27/0011", payment_mode="Online Payment", reference_no="TXN-58192041", reference_date=date(2026, 2, 11)),
            FeeRecord(tenant_id=tenant.id, student_id=fiona_student.id, session="2026-2027", due_date=date(2026, 2, 10), paid_date=date(2026, 2, 7), tuition_fee=Decimal("3500.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("4000.00"), status="Paid", receipt_no="APX/26-27/0012", payment_mode="Online Payment", reference_no="TXN-69201938", reference_date=date(2026, 2, 7)),

            # March (Mix of Paid & Overdue)
            FeeRecord(tenant_id=tenant.id, student_id=alice_student.id, session="2026-2027", due_date=date(2026, 3, 5), paid_date=date(2026, 3, 4), tuition_fee=Decimal("4500.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("5000.00"), status="Paid", receipt_no="APX/26-27/0013", payment_mode="Online Payment", reference_no="TXN-88192049", reference_date=date(2026, 3, 4)),
            FeeRecord(tenant_id=tenant.id, student_id=bob_student.id, session="2026-2027", due_date=date(2026, 3, 5), paid_date=None, tuition_fee=Decimal("4500.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("5000.00"), status="Overdue", remarks="First late notice dispatched"),
            FeeRecord(tenant_id=tenant.id, student_id=charlie_student.id, session="2026-2027", due_date=date(2026, 3, 5), paid_date=None, tuition_fee=Decimal("4000.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("4500.00"), status="Overdue", remarks="Pending parent response"),
            FeeRecord(tenant_id=tenant.id, student_id=diana_student.id, session="2026-2027", due_date=date(2026, 3, 5), paid_date=date(2026, 3, 5), tuition_fee=Decimal("4000.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("4500.00"), status="Paid", receipt_no="APX/26-27/0014", payment_mode="UPI", reference_no="UPI-449102938", reference_date=date(2026, 3, 5)),
            FeeRecord(tenant_id=tenant.id, student_id=ethan_student.id, session="2026-2027", due_date=date(2026, 3, 5), paid_date=None, tuition_fee=Decimal("3500.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("4000.00"), status="Overdue"),
            FeeRecord(tenant_id=tenant.id, student_id=fiona_student.id, session="2026-2027", due_date=date(2026, 3, 5), paid_date=date(2026, 3, 3), tuition_fee=Decimal("3500.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("4000.00"), status="Paid", receipt_no="APX/26-27/0015", payment_mode="Online Payment", reference_no="TXN-11928304", reference_date=date(2026, 3, 3)),

            # April (Pending)
            FeeRecord(tenant_id=tenant.id, student_id=alice_student.id, session="2026-2027", due_date=date(2026, 4, 15), paid_date=None, tuition_fee=Decimal("4500.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("5000.00"), status="Pending"),
            FeeRecord(tenant_id=tenant.id, student_id=bob_student.id, session="2026-2027", due_date=date(2026, 4, 15), paid_date=None, tuition_fee=Decimal("4500.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("5000.00"), status="Pending"),
            FeeRecord(tenant_id=tenant.id, student_id=charlie_student.id, session="2026-2027", due_date=date(2026, 4, 15), paid_date=None, tuition_fee=Decimal("4000.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("4500.00"), status="Pending"),
            FeeRecord(tenant_id=tenant.id, student_id=diana_student.id, session="2026-2027", due_date=date(2026, 4, 15), paid_date=None, tuition_fee=Decimal("4000.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("4500.00"), status="Pending"),
            FeeRecord(tenant_id=tenant.id, student_id=ethan_student.id, session="2026-2027", due_date=date(2026, 4, 15), paid_date=None, tuition_fee=Decimal("3500.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("4000.00"), status="Pending"),
            FeeRecord(tenant_id=tenant.id, student_id=fiona_student.id, session="2026-2027", due_date=date(2026, 4, 15), paid_date=None, tuition_fee=Decimal("3500.00"), miscellaneous_fee=Decimal("500.00"), total_amount=Decimal("4000.00"), status="Pending"),
        ]
        db.add_all(demo_fees)
        print("✅ Seeded 24 Demo Fee Records across Jan-Apr (Paid, Pending, Overdue)")

        await db.commit()
        print("✅ Recorded 10 Days of Attendance for both students")

    print("\n" + "=" * 65)
    print("🎉 SEEDING COMPLETED SUCCESSFULLY!")
    print("=" * 65)
    print(f"Institute Subdomain : apex")
    print(f"Institute Name      : Apex Institute of Science & Technology")
    print(f"Branding Logo URL   : https://images.unsplash.com/photo-1546410531-bb4caa6b424d?w=300")
    print("-" * 65)
    print("USER LOGINS FOR TESTING (Role, Email, Password):")
    print("1. [ADMIN]   Email: admin@apex.edu     Password: Admin@123")
    print("2. [TEACHER] Email: teacher@apex.edu   Password: Teacher@123")
    print("3. [STUDENT] Email: student1@apex.edu  Password: Student@123 (Alice Walker)")
    print("4. [STUDENT] Email: student2@apex.edu  Password: Student@123 (Bob Miller)")
    print("=" * 65)


if __name__ == "__main__":
    asyncio.run(seed())
