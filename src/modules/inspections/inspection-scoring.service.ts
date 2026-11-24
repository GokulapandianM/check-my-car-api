import { Injectable } from '@nestjs/common';
import { InspectionItemStatus } from '../../common/enums/inspection-item-status.enum';
import { InspectionItemType } from '../../common/enums/inspection-item-type.enum';
import { InspectionRating } from '../../common/enums/inspection-rating.enum';
import { InspectionVerdict } from '../../common/enums/inspection-verdict.enum';
import {
  TemplateItem,
  TemplateSection,
  TemplateStructure,
} from '../../schemas/inspection-template.schema';
import {
  InspectionItemResponse,
  InspectionKeyFinding,
  InspectionScoring,
  InspectionSectionScore,
} from '../../schemas/inspection.schema';

// Only STATUS_SELECT items carry a numeric score — NUMBER_INPUT, TEXT_AREA,
// and COMPOSITE items are recorded as supporting evidence (odometer reading,
// DTC code list, battery voltage...) but have no single "how good is this"
// answer, so they're excluded from the score rather than forced into one.
const ITEM_STATUS_SCORE: Partial<Record<InspectionItemStatus, number>> = {
  [InspectionItemStatus.NORMAL]: 100,
  [InspectionItemStatus.REPLACED]: 85,
  [InspectionItemStatus.REPAINTED]: 70,
  [InspectionItemStatus.WARNING]: 50,
  [InspectionItemStatus.DAMAGED]: 30,
  [InspectionItemStatus.CRITICAL]: 10,
  // NOT_CHECKED has no entry — excluded from scoring, not penalized as 0.
};

const NOTABLE_FINDING_STATUSES: Partial<Record<InspectionItemStatus, number>> =
  {
    [InspectionItemStatus.CRITICAL]: 0,
    [InspectionItemStatus.DAMAGED]: 1,
    [InspectionItemStatus.WARNING]: 2,
  };

@Injectable()
export class InspectionScoringService {
  calculateItemScore(
    item: TemplateItem,
    response: InspectionItemResponse | undefined,
  ): number | null {
    if (item.type !== InspectionItemType.STATUS_SELECT) return null;
    if (!response?.status) return null;
    return ITEM_STATUS_SCORE[response.status] ?? null;
  }

  calculateSectionScore(
    section: TemplateSection,
    responseByItemId: Map<string, InspectionItemResponse>,
  ): number | null {
    let weightedSum = 0;
    let weightTotal = 0;
    for (const item of section.items) {
      const itemScore = this.calculateItemScore(
        item,
        responseByItemId.get(item.id),
      );
      if (itemScore === null) continue;
      const weight = item.weight ?? 1;
      weightedSum += itemScore * weight;
      weightTotal += weight;
    }
    if (weightTotal === 0) return null;
    return Math.round((weightedSum / weightTotal) * 10) / 10;
  }

  calculateOverallScore(
    sectionScores: Array<{ score: number | null; weight: number }>,
  ): number | null {
    let weightedSum = 0;
    let weightTotal = 0;
    for (const s of sectionScores) {
      if (s.score === null) continue;
      weightedSum += s.score * s.weight;
      weightTotal += s.weight;
    }
    if (weightTotal === 0) return null;
    return Math.round((weightedSum / weightTotal) * 10) / 10;
  }

  getRating(overallScore: number | null): InspectionRating | undefined {
    if (overallScore === null) return undefined;
    if (overallScore >= 90) return InspectionRating.EXCELLENT;
    if (overallScore >= 75) return InspectionRating.GOOD;
    if (overallScore >= 60) return InspectionRating.FAIR;
    if (overallScore >= 40) return InspectionRating.POOR;
    return InspectionRating.CRITICAL;
  }

  // Distinct from the rating: a buy/don't-buy signal that also weighs how
  // many CRITICAL items were found, not just the averaged score — a car
  // can average "fair" while having one deal-breaker critical item.
  getVerdict(
    overallScore: number | null,
    criticalCount: number,
  ): InspectionVerdict | undefined {
    if (overallScore === null) return undefined;
    if (criticalCount === 0 && overallScore >= 80) {
      return InspectionVerdict.RECOMMENDED;
    }
    if (criticalCount <= 2 && overallScore >= 60) {
      return InspectionVerdict.RECOMMENDED_WITH_CONDITIONS;
    }
    return InspectionVerdict.NOT_RECOMMENDED;
  }

  extractKeyFindings(
    structure: TemplateStructure,
    responseByItemId: Map<string, InspectionItemResponse>,
  ): InspectionKeyFinding[] {
    const findings: InspectionKeyFinding[] = [];
    for (const section of structure.sections) {
      for (const item of section.items) {
        const response = responseByItemId.get(item.id);
        if (!response?.status) continue;
        if (!(response.status in NOTABLE_FINDING_STATUSES)) continue;
        findings.push({
          sectionId: section.id,
          itemId: item.id,
          label: item.label,
          status: response.status,
          note: response.note,
        });
      }
    }
    return findings.sort(
      (a, b) =>
        NOTABLE_FINDING_STATUSES[a.status]! -
        NOTABLE_FINDING_STATUSES[b.status]!,
    );
  }

  score(
    structure: TemplateStructure,
    responses: InspectionItemResponse[],
  ): InspectionScoring {
    const responseByItemId = new Map(responses.map((r) => [r.itemId, r]));

    const sectionScores: InspectionSectionScore[] = structure.sections.map(
      (section) => ({
        sectionId: section.id,
        sectionName: section.name,
        score: this.calculateSectionScore(section, responseByItemId),
        weight: section.weight,
      }),
    );

    const overallScore = this.calculateOverallScore(sectionScores);
    const criticalCount = responses.filter(
      (r) => r.status === InspectionItemStatus.CRITICAL,
    ).length;

    return {
      overallScore,
      rating: this.getRating(overallScore),
      verdict: this.getVerdict(overallScore, criticalCount),
      sectionScores,
      keyFindings: this.extractKeyFindings(structure, responseByItemId),
    };
  }
}
