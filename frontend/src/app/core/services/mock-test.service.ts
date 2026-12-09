import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import {
  ApiResponse,
  CreateMockTestRequest,
  MockTestDetail,
  MockTestListResponse,
  MockTestQuestion,
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class MockTestService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/mock-tests';

  generate(payload: CreateMockTestRequest): Observable<MockTestDetail> {
    return this.http
      .post<ApiResponse<MockTestDetail>>(`${this.baseUrl}/generate`, payload)
      .pipe(map((res) => res.data));
  }

  list(query = '', status = '', page = 0, size = 10): Observable<MockTestListResponse> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (query.trim()) params = params.set('query', query.trim());
    if (status.trim()) params = params.set('status', status.trim());
    return this.http
      .get<ApiResponse<MockTestListResponse>>(this.baseUrl, { params })
      .pipe(map((res) => res.data));
  }

  getById(id: number): Observable<MockTestDetail> {
    return this.http
      .get<ApiResponse<MockTestDetail>>(`${this.baseUrl}/${id}`)
      .pipe(map((res) => res.data));
  }

  submitMcqAnswer(testId: number, questionId: number, selectedOptionIndex: number): Observable<MockTestQuestion> {
    return this.http
      .post<ApiResponse<MockTestQuestion>>(
        `${this.baseUrl}/${testId}/questions/${questionId}/answer`,
        { selectedOptionIndex }
      )
      .pipe(map((res) => res.data));
  }

  submitCodingAnswer(
    testId: number,
    questionId: number,
    userCode: string,
    evaluateNow = false
  ): Observable<MockTestQuestion> {
    return this.http
      .post<ApiResponse<MockTestQuestion>>(
        `${this.baseUrl}/${testId}/questions/${questionId}/code`,
        { userCode, evaluateNow }
      )
      .pipe(map((res) => res.data));
  }

  submitTest(
    testId: number,
    finalMcqAnswers?: Record<number, number>,
    finalCodingAnswers?: Record<number, string>
  ): Observable<MockTestDetail> {
    return this.http
      .post<ApiResponse<MockTestDetail>>(`${this.baseUrl}/${testId}/submit`, {
        finalMcqAnswers: finalMcqAnswers || {},
        finalCodingAnswers: finalCodingAnswers || {},
      })
      .pipe(map((res) => res.data));
  }

  delete(id: number): Observable<void> {
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/${id}`).pipe(map(() => undefined));
  }
}
