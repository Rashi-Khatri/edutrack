import uuid
from collections import defaultdict
from decimal import Decimal
from typing import List, Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.models.attendance import Attendance, AttendanceStatus
from app.models.chapter_test import ChapterTest
from app.models.mark import Mark
from app.models.academic import Subject
from app.schemas.attendance import AttendanceResponse, StudentAttendanceStatsResponse
from app.schemas.mark import (
    ChapterTrendItem,
    StudentTrendsResponse,
    SubjectTrendItem,
)


class StudentAnalyticsService:
    @staticmethod
    async def get_student_trends(
        db: AsyncSession,
        tenant_id: uuid.UUID,
        student_id: uuid.UUID,
    ) -> StudentTrendsResponse:
        """
        Calculates chapter-wise score progression, subject moving averages, and improvement direction.
        """
        stmt = (
            select(Mark)
            .where(
                Mark.tenant_id == tenant_id,
                Mark.student_id == student_id,
            )
            .options(
                selectinload(Mark.test).selectinload(ChapterTest.subject)
            )
        )
        result = await db.execute(stmt)
        marks = result.scalars().all()

        if not marks:
            return StudentTrendsResponse(
                student_id=student_id,
                overall_average_percentage=Decimal("0.00"),
                total_tests_taken=0,
                subjects=[]
            )

        # Group by subject
        subject_marks = defaultdict(list)
        total_pct_sum = Decimal("0.00")
        total_tests = 0

        for mark in marks:
            if not mark.test or not mark.test.subject:
                continue
            subject_marks[mark.test.subject].append(mark)

        subject_trend_items: List[SubjectTrendItem] = []

        for subject, s_marks in subject_marks.items():
            # Sort chronologically by test_date (and secondary by chapter_number)
            s_marks.sort(key=lambda m: (m.test.test_date, m.test.chapter_number or 0, m.test.title))

            chapter_items: List[ChapterTrendItem] = []
            prev_pct: Optional[Decimal] = None
            subject_pct_sum = Decimal("0.00")
            highest_pct = Decimal("0.00")
            lowest_pct = Decimal("100.00")

            for m in s_marks:
                max_m = Decimal(str(m.test.max_marks)) if m.test.max_marks > 0 else Decimal("100.00")
                obtained = Decimal(str(m.marks_obtained))
                pct = round((obtained / max_m) * Decimal("100.00"), 2)

                delta: Optional[Decimal] = None
                if prev_pct is not None:
                    delta = round(pct - prev_pct, 2)

                chapter_items.append(
                    ChapterTrendItem(
                        test_id=m.test_id,
                        test_title=m.test.title,
                        chapter_number=m.test.chapter_number or 1,
                        chapters_covered=m.test.chapters_covered,
                        test_date=m.test.test_date,
                        marks_obtained=obtained,
                        max_marks=max_m,
                        percentage=pct,
                        delta_from_previous=delta,
                    )
                )

                subject_pct_sum += pct
                total_pct_sum += pct
                total_tests += 1

                if pct > highest_pct:
                    highest_pct = pct
                if pct < lowest_pct:
                    lowest_pct = pct

                prev_pct = pct

            count = len(chapter_items)
            avg_pct = round(subject_pct_sum / Decimal(str(count)), 2) if count > 0 else Decimal("0.00")

            # Determine improvement trajectory
            if count <= 1:
                trend_dir = "INSUFFICIENT_DATA"
            else:
                first_pct = chapter_items[0].percentage
                last_pct = chapter_items[-1].percentage
                diff = last_pct - first_pct
                if diff >= Decimal("3.00"):
                    trend_dir = "UPWARD"
                elif diff <= Decimal("-3.00"):
                    trend_dir = "DECLINING"
                else:
                    trend_dir = "STABLE"

            subject_trend_items.append(
                SubjectTrendItem(
                    subject_id=subject.id,
                    subject_name=subject.name,
                    tests_count=count,
                    average_percentage=avg_pct,
                    highest_percentage=highest_pct,
                    lowest_percentage=lowest_pct,
                    trend_direction=trend_dir,
                    chapter_progression=chapter_items,
                )
            )

        overall_avg = (
            round(total_pct_sum / Decimal(str(total_tests)), 2)
            if total_tests > 0
            else Decimal("0.00")
        )

        return StudentTrendsResponse(
            student_id=student_id,
            overall_average_percentage=overall_avg,
            total_tests_taken=total_tests,
            subjects=subject_trend_items,
        )

    @staticmethod
    async def get_student_attendance_stats(
        db: AsyncSession,
        tenant_id: uuid.UUID,
        student_id: uuid.UUID,
    ) -> StudentAttendanceStatsResponse:
        """
        Computes overall attendance rate, present count, absent count, and returns chronological history.
        """
        stmt = (
            select(Attendance)
            .where(
                Attendance.tenant_id == tenant_id,
                Attendance.student_id == student_id,
            )
            .order_by(Attendance.date.desc())
        )
        result = await db.execute(stmt)
        records = result.scalars().all()

        total = len(records)
        present = 0
        absent = 0
        late = 0
        excused = 0

        for r in records:
            if r.status == AttendanceStatus.PRESENT:
                present += 1
            elif r.status == AttendanceStatus.ABSENT:
                absent += 1
            elif r.status == AttendanceStatus.LATE:
                late += 1
            elif r.status == AttendanceStatus.EXCUSED:
                excused += 1

        effective_attended = present + (late * Decimal("0.5"))
        attendance_pct = (
            round((Decimal(str(effective_attended)) / Decimal(str(total))) * Decimal("100.00"), 2)
            if total > 0
            else Decimal("0.00")
        )

        return StudentAttendanceStatsResponse(
            student_id=student_id,
            total_days=total,
            present_days=present,
            absent_days=absent,
            late_days=late,
            excused_days=excused,
            attendance_percentage=attendance_pct,
            records=[AttendanceResponse.model_validate(r) for r in records],
        )
