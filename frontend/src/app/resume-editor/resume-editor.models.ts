import { RegenerateSectionResponse } from '../core/models/api.models';

export interface AiAction {
  code: string;
  label: string;
}

/** An AI suggestion waiting for the user to accept or reject. */
export interface PendingAiReview {
  targetType: 'SUMMARY' | 'EXPERIENCE' | 'PROJECTS';
  sectionIndex: number;
  itemIndex: number | null;
  response: RegenerateSectionResponse;
  originalText: string;
  originalBullets: string[];
}

/** Emitted by a section editor when the user picks an AI action on one of its items. */
export interface SectionItemAiAction {
  itemType: 'EXPERIENCE' | 'PROJECTS';
  itemIndex: number;
  actionType: string;
}
