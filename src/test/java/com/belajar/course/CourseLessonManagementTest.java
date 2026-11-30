package com.belajar.course;

import com.belajar.course.config.storage.FileStorageService;
import com.belajar.course.dto.RequestDto.CreateLessonRequest;
import com.belajar.course.dto.RequestDto.UpdateLessonRequest;
import com.belajar.course.exception.BadRequestException;
import com.belajar.course.exception.UnauthorizedException;
import com.belajar.course.model.enums.LessonType;
import com.belajar.course.model.models.Course;
import com.belajar.course.model.models.Lesson;
import com.belajar.course.model.models.Module;
import com.belajar.course.model.models.User;
import com.belajar.course.repository.CourseRepository;
import com.belajar.course.repository.EnrollmentRepository;
import com.belajar.course.repository.LessonProgressRepository;
import com.belajar.course.repository.LessonRepository;
import com.belajar.course.repository.ModuleRepository;
import com.belajar.course.service.CourseService;
import com.belajar.course.util.SecurityUtil;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.InOrder;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CourseLessonManagementTest {

    @Mock
    private CourseRepository courseRepository;
    @Mock
    private ModuleRepository moduleRepository;
    @Mock
    private LessonRepository lessonRepository;
    @Mock
    private LessonProgressRepository lessonProgressRepository;
    @Mock
    private EnrollmentRepository enrollmentRepository;
    @Mock
    private FileStorageService fileStorageService;
    @Mock
    private SecurityUtil securityUtil;

    @InjectMocks
    private CourseService courseService;

    private Module module;
    private Lesson firstLesson;
    private Lesson secondLesson;

    @BeforeEach
    void setUp() {
        User instructor = User.builder().id(10L).build();
        Course course = Course.builder()
                .id(20L)
                .instructor(instructor)
                .build();
        module = Module.builder()
                .id(30L)
                .course(course)
                .lessons(new ArrayList<>())
                .build();
        firstLesson = Lesson.builder().id(40L).module(module).orderIndex(1).build();
        secondLesson = Lesson.builder().id(41L).module(module).orderIndex(2).build();
        module.getLessons().addAll(List.of(firstLesson, secondLesson));

        when(securityUtil.isOwner(10L)).thenReturn(true);
    }

    @Test
    void reorderLessonsPersistsRequestedOrderWithContiguousIndexes() {
        when(moduleRepository.findById(30L)).thenReturn(Optional.of(module));
        when(lessonRepository.findByModuleIdOrderByOrderIndexAscIdAsc(30L))
                .thenReturn(List.of(firstLesson, secondLesson));

        var result = courseService.reorderLessons(30L, List.of(41L, 40L));

        assertEquals(1, secondLesson.getOrderIndex());
        assertEquals(2, firstLesson.getOrderIndex());
        assertEquals(41L, result.getLessons().get(0).getId());
        verify(lessonRepository).saveAll(List.of(secondLesson, firstLesson));
    }

    @Test
    void addLessonInsertsAtRequestedPositionAndRenumbersExistingLessons() {
        when(moduleRepository.findById(30L)).thenReturn(Optional.of(module));
        List<Lesson> persistedLessons = new ArrayList<>(List.of(firstLesson, secondLesson));
        when(lessonRepository.findByModuleIdOrderByOrderIndexAscIdAsc(30L))
                .thenAnswer(invocation -> new ArrayList<>(persistedLessons));
        doAnswer(invocation -> {
            Lesson lesson = invocation.getArgument(0);
            lesson.setId(42L);
            persistedLessons.add(lesson);
            return lesson;
        }).when(lessonRepository).save(any(Lesson.class));
        CreateLessonRequest request = new CreateLessonRequest();
        request.setTitle("New lesson");
        request.setType(LessonType.ARTICLE);
        request.setOrderIndex(2);

        var result = courseService.addLesson(30L, request);

        assertEquals(42L, result.getId());
        assertEquals(1, firstLesson.getOrderIndex());
        assertEquals(2, result.getOrderIndex());
        assertEquals(3, secondLesson.getOrderIndex());
        verify(lessonRepository).saveAll(anyList());
    }

    @Test
    void updateLessonChangesContentAndOrder() {
        when(lessonRepository.findById(40L)).thenReturn(Optional.of(firstLesson));
        when(lessonRepository.findByModuleIdOrderByOrderIndexAscIdAsc(30L))
                .thenReturn(List.of(firstLesson, secondLesson));
        UpdateLessonRequest request = new UpdateLessonRequest();
        request.setTitle("Updated lesson");
        request.setType(LessonType.VIDEO);
        request.setOrderIndex(2);
        request.setVideoUrl("https://example.com/lesson");

        var result = courseService.updateLesson(40L, request);

        assertEquals("Updated lesson", result.getTitle());
        assertEquals("https://example.com/lesson", result.getVideoUrl());
        assertEquals(1, secondLesson.getOrderIndex());
        assertEquals(2, firstLesson.getOrderIndex());
    }

    @Test
    void deleteLessonRemovesProgressAndCompactsOrder() {
        when(lessonRepository.findById(41L)).thenReturn(Optional.of(secondLesson));
        when(lessonRepository.findByModuleIdOrderByOrderIndexAscIdAsc(30L))
                .thenReturn(List.of(firstLesson));

        courseService.deleteLesson(41L);

        InOrder deletionOrder = inOrder(lessonProgressRepository, lessonRepository);
        deletionOrder.verify(lessonProgressRepository).deleteByLessonId(41L);
        deletionOrder.verify(lessonRepository).delete(secondLesson);
        assertEquals(1, firstLesson.getOrderIndex());
        verify(lessonRepository).saveAll(List.of(firstLesson));
    }

    @Test
    void reorderLessonsRejectsIdsThatDoNotExactlyMatchModuleLessons() {
        when(moduleRepository.findById(30L)).thenReturn(Optional.of(module));
        when(lessonRepository.findByModuleIdOrderByOrderIndexAscIdAsc(30L))
                .thenReturn(List.of(firstLesson, secondLesson));

        assertThrows(BadRequestException.class,
                () -> courseService.reorderLessons(30L, List.of(40L, 40L)));
    }

    @Test
    void reorderLessonsRequiresCourseOwnership() {
        when(moduleRepository.findById(30L)).thenReturn(Optional.of(module));
        when(securityUtil.isOwner(10L)).thenReturn(false);

        assertThrows(UnauthorizedException.class,
                () -> courseService.reorderLessons(30L, List.of(40L, 41L)));
        verify(lessonRepository, never()).findByModuleIdOrderByOrderIndexAscIdAsc(30L);
    }

}
