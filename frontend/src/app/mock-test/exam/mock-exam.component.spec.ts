import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { MockExamComponent } from './mock-exam.component';
import { MockTestService } from '../../core/services/mock-test.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../core/services/confirm.service';
import { MockTestDetail } from '../../core/models/api.models';

describe('MockExamComponent', () => {
  let mockTestSpy: jasmine.SpyObj<MockTestService>;
  let confirmSpy: jasmine.SpyObj<ConfirmService>;
  let fixture: ComponentFixture<MockExamComponent>;
  let comp: MockExamComponent;

  function detail(remainingSeconds: number): MockTestDetail {
    return {
      test: { id: 7, status: 'IN_PROGRESS', remainingSeconds, instantFeedback: false, skills: ['Go'] } as any,
      questions: [
        { id: 1, questionOrder: 1, questionType: 'MCQ', options: ['a', 'b'], answered: false } as any,
        { id: 2, questionOrder: 2, questionType: 'CODING', options: [], starterCode: 'start', answered: false } as any,
      ],
      improvementReport: null,
    };
  }

  function create(remainingSeconds = 600) {
    fixture = TestBed.createComponent(MockExamComponent);
    fixture.componentRef.setInput('test', detail(remainingSeconds));
    comp = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(async () => {
    mockTestSpy = jasmine.createSpyObj('MockTestService', ['submitMcqAnswer', 'submitCodingAnswer', 'submitTest']);
    mockTestSpy.submitTest.and.returnValue(of({ ...detail(0), test: { ...detail(0).test, status: 'COMPLETED' } }));
    confirmSpy = jasmine.createSpyObj('ConfirmService', ['confirm']);

    await TestBed.configureTestingModule({
      imports: [MockExamComponent, NoopAnimationsModule],
      providers: [
        { provide: MockTestService, useValue: mockTestSpy },
        { provide: ToastService, useValue: jasmine.createSpyObj('ToastService', ['success', 'error', 'info']) },
        { provide: ConfirmService, useValue: confirmSpy },
      ],
    }).compileComponents();
  });

  afterEach(() => fixture?.destroy());

  it('seeds coding buffers from starter code and navigates questions', () => {
    create();
    expect(comp.getCodeBuffer(comp.activeTest().questions[1])).toBe('start');
    expect(comp.currentQuestion()?.id).toBe(1);
    comp.stepQuestion(1);
    expect(comp.currentQuestion()?.id).toBe(2);
    comp.stepQuestion(1);
    expect(comp.currentQuestion()?.id).toBe(2);
    comp.selectQuestionById(1);
    expect(comp.currentQuestionIndex()).toBe(0);
    comp.paletteFilter.set('CODING');
    expect(comp.filteredPaletteQuestions().map((q) => q.id)).toEqual([2]);
  });

  it('counts down and auto-submits when time runs out', fakeAsync(() => {
    create(3);
    const submitted = jasmine.createSpy('submitted');
    comp.submitted.subscribe(submitted);

    tick(1000);
    expect(comp.remainingSeconds()).toBe(2);
    tick(2000);
    expect(comp.remainingSeconds()).toBe(0);
    expect(mockTestSpy.submitTest).toHaveBeenCalledOnceWith(7, {}, { 2: 'start' });
    expect(submitted).toHaveBeenCalled();

    tick(5000);
    expect(mockTestSpy.submitTest).toHaveBeenCalledTimes(1);
  }));

  it('stops the timer when destroyed', fakeAsync(() => {
    create(600);
    fixture.destroy();
    tick(5000);
    expect(comp.remainingSeconds()).toBe(600);
  }));

  it('asks for confirmation before submitting with unanswered questions', fakeAsync(() => {
    create();
    confirmSpy.confirm.and.returnValue(of(undefined));
    comp.confirmAndSubmitTest();
    expect(confirmSpy.confirm).toHaveBeenCalledWith(jasmine.objectContaining({ title: 'Submit Mock Test Now?' }));
    expect(mockTestSpy.submitTest).toHaveBeenCalled();
    fixture.destroy();
  }));

  it('emits exit when pausing', fakeAsync(() => {
    create();
    const exit = jasmine.createSpy('exit');
    comp.exit.subscribe(exit);
    comp.exitToSetup();
    expect(exit).toHaveBeenCalled();
    fixture.destroy();
  }));
});
