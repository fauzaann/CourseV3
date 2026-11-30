package com.belajar.course.service;

import com.belajar.course.config.storage.FileStorageService;
import com.belajar.course.dto.RequestDto.CreateCourseRequest;
import com.belajar.course.dto.RequestDto.CreateLessonRequest;
import com.belajar.course.dto.RequestDto.CreateModuleRequest;
import com.belajar.course.dto.RequestDto.UpdateLessonRequest;
import com.belajar.course.dto.RequestDto.UpdateCourseRequest;
import com.belajar.course.dto.ResponseDto.*;
import com.belajar.course.exception.BadRequestException;
import com.belajar.course.exception.ResourceNotFoundException;
import com.belajar.course.exception.UnauthorizedException;
import com.belajar.course.model.models.*;
import com.belajar.course.model.models.Module;
import com.belajar.course.model.enums.CourseCategory;
import com.belajar.course.model.enums.CourseLevel;
import com.belajar.course.model.enums.CourseStatus;
import com.belajar.course.model.enums.Role;
import com.belajar.course.repository.CourseRepository;
import com.belajar.course.repository.EnrollmentRepository;
import com.belajar.course.repository.LessonProgressRepository;
import com.belajar.course.repository.LessonRepository;
import com.belajar.course.repository.ModuleRepository;
import com.belajar.course.util.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CourseService {

    private final CourseRepository courseRepository;
    private final ModuleRepository moduleRepository;
    private final LessonRepository lessonRepository;
    private final LessonProgressRepository lessonProgressRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final FileStorageService fileStorageService;
    private final SecurityUtil securityUtil;

    @Transactional
    public CourseResponse createCourse(CreateCourseRequest request) {
        User instructor = securityUtil.getCurrentUser();
        Course course = Course.builder()
                .title(request.getTitle())
                .description(request.getDescription())
                .price(request.getPrice())
                .category(request.getCategory())
                .level(request.getLevel())
                .instructor(instructor)
                .status(CourseStatus.DRAFT)
                .build();
        return mapToCourseResponse(courseRepository.save(course));
    }

    @Transactional
    public CourseResponse updateCourse(Long id, UpdateCourseRequest request) {
        Course course = findCourseOrThrow(id);
        verifyInstructor(course);

        if (request.getTitle() != null)       course.setTitle(request.getTitle());
        if (request.getDescription() != null)  course.setDescription(request.getDescription());
        if (request.getPrice() != null)        course.setPrice(request.getPrice());
        if (request.getCategory() != null)     course.setCategory(request.getCategory());
        if (request.getLevel() != null)        course.setLevel(request.getLevel());
        if (request.getStatus() != null)       course.setStatus(request.getStatus());

        return mapToCourseResponse(courseRepository.save(course));
    }

    public CourseResponse getCourseById(Long id) {
        Course course = findCourseOrThrow(id);
        return mapToCourseResponse(course, canAccessLessons(course));
    }

    public Page<CourseSummaryResponse> getPublishedCourses(Pageable pageable) {
        return courseRepository.findByStatus(CourseStatus.PUBLISHED, pageable)
                .map(this::mapToSummaryResponse);
    }

    public Page<CourseSummaryResponse> searchCourses(String keyword, Pageable pageable) {
        return courseRepository.searchByKeyword(keyword, pageable)
                .map(this::mapToSummaryResponse);
    }

    public Page<CourseSummaryResponse> filterCourses(String category, String level, Pageable pageable) {
        CourseCategory cat = category != null ? CourseCategory.valueOf(category.toUpperCase()) : null;
        CourseLevel lvl = level != null ? CourseLevel.valueOf(level.toUpperCase()) : null;
        return courseRepository.findByFilter(cat, lvl, pageable).map(this::mapToSummaryResponse);
    }

    public List<CourseSummaryResponse> getMyCourses() {
        User instructor = securityUtil.getCurrentUser();
        return courseRepository.findByInstructor(instructor)
                .stream().map(this::mapToSummaryResponse).collect(Collectors.toList());
    }

    @Transactional
    public void uploadThumbnail(Long courseId, MultipartFile file) throws IOException {
        Course course = findCourseOrThrow(courseId);
        verifyInstructor(course);
        if (course.getThumbnail() != null) fileStorageService.deleteFile(course.getThumbnail());
        course.setThumbnail(fileStorageService.storeImage(file, "thumbnails"));
        courseRepository.save(course);
    }

    @Transactional
    public void deleteCourse(Long id) {
        Course course = findCourseOrThrow(id);
        verifyInstructor(course);
        courseRepository.delete(course);
    }

    @Transactional
    public ModuleResponse addModule(Long courseId, CreateModuleRequest request) {
        Course course = findCourseOrThrow(courseId);
        verifyInstructor(course);
        Module module = Module.builder()
                .title(request.getTitle())
                .description(request.getDescription())
                .orderIndex(request.getOrderIndex())
                .course(course)
                .build();
        return mapToModuleResponse(moduleRepository.save(module));
    }

    @Transactional
    public LessonResponse addLesson(Long moduleId, CreateLessonRequest request) {
        Module module = findModuleOrThrow(moduleId);
        verifyInstructor(module.getCourse());

        List<Lesson> orderedLessons = getOrderedLessons(moduleId);
        int targetIndex = Math.min(request.getOrderIndex() - 1, orderedLessons.size());
        Lesson lesson = Lesson.builder()
                .title(request.getTitle())
                .content(request.getContent())
                .videoUrl(request.getVideoUrl())
                .fileUrl(request.getFileUrl())
                .durationMinutes(request.getDurationMinutes())
                .type(request.getType())
                .orderIndex(targetIndex + 1)
                .module(module)
                .build();
        Lesson saved = lessonRepository.save(lesson);

        orderedLessons.add(targetIndex, saved);
        saveLessonOrder(orderedLessons);

        return mapToLessonResponse(saved);
    }

    @Transactional
    public LessonResponse updateLesson(Long lessonId, UpdateLessonRequest request) {
        Lesson lesson = findLessonOrThrow(lessonId);
        Module module = lesson.getModule();
        verifyInstructor(module.getCourse());

        lesson.setTitle(request.getTitle());
        lesson.setContent(request.getContent());
        lesson.setVideoUrl(request.getVideoUrl());
        lesson.setFileUrl(request.getFileUrl());
        lesson.setDurationMinutes(request.getDurationMinutes());
        lesson.setType(request.getType());
        lessonRepository.save(lesson);

        List<Lesson> orderedLessons = getOrderedLessons(module.getId());
        orderedLessons.removeIf(item -> item.getId().equals(lessonId));
        int targetIndex = Math.min(request.getOrderIndex() - 1, orderedLessons.size());
        orderedLessons.add(targetIndex, lesson);
        saveLessonOrder(orderedLessons);

        return mapToLessonResponse(lesson);
    }

    @Transactional
    public void deleteLesson(Long lessonId) {
        Lesson lesson = findLessonOrThrow(lessonId);
        Long moduleId = lesson.getModule().getId();
        verifyInstructor(lesson.getModule().getCourse());

        lessonProgressRepository.deleteByLessonId(lessonId);
        lessonRepository.delete(lesson);
        saveLessonOrder(getOrderedLessons(moduleId));
    }

    @Transactional
    public ModuleResponse reorderLessons(Long moduleId, List<Long> lessonIds) {
        Module module = findModuleOrThrow(moduleId);
        verifyInstructor(module.getCourse());

        List<Lesson> moduleLessons = getOrderedLessons(moduleId);
        Map<Long, Lesson> lessonsById = new HashMap<>();
        moduleLessons.forEach(lesson -> lessonsById.put(lesson.getId(), lesson));
        Set<Long> requestedIds = new HashSet<>(lessonIds);
        if (requestedIds.size() != lessonIds.size()
                || !requestedIds.equals(lessonsById.keySet())) {
            throw new BadRequestException("Urutan harus memuat setiap lesson dalam modul tepat satu kali");
        }

        List<Lesson> orderedLessons = lessonIds.stream()
                .map(lessonsById::get)
                .collect(Collectors.toCollection(ArrayList::new));
        saveLessonOrder(orderedLessons);

        return mapToModuleResponse(module);
    }

    // ---- Private Helpers ----

    private Module findModuleOrThrow(Long id) {
        return moduleRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Module", id));
    }

    private Lesson findLessonOrThrow(Long id) {
        return lessonRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Lesson", id));
    }

    private List<Lesson> getOrderedLessons(Long moduleId) {
        return new ArrayList<>(lessonRepository.findByModuleIdOrderByOrderIndexAscIdAsc(moduleId));
    }

    private void saveLessonOrder(List<Lesson> lessons) {
        for (int index = 0; index < lessons.size(); index++) {
            lessons.get(index).setOrderIndex(index + 1);
        }
        lessonRepository.saveAll(lessons);
    }

    private LessonResponse mapToLessonResponse(Lesson lesson) {
        return LessonResponse.builder()
                .id(lesson.getId())
                .title(lesson.getTitle())
                .content(lesson.getContent())
                .videoUrl(lesson.getVideoUrl())
                .fileUrl(lesson.getFileUrl())
                .durationMinutes(lesson.getDurationMinutes())
                .orderIndex(lesson.getOrderIndex())
                .type(lesson.getType() != null ? lesson.getType().name() : null)
                .build();
    }

    private Course findCourseOrThrow(Long id) {
        return courseRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Course", id));
    }

    private void verifyInstructor(Course course) {
        if (!securityUtil.isOwner(course.getInstructor().getId()) && !securityUtil.hasRole(Role.ADMIN)) {
            throw new UnauthorizedException("Anda tidak memiliki akses ke course ini");
        }
    }

    private boolean canAccessLessons(Course course) {
        if (!securityUtil.isAuthenticated()) {
            return false;
        }

        if (securityUtil.hasRole(Role.ADMIN)
                || securityUtil.isOwner(course.getInstructor().getId())) {
            return true;
        }

        User currentUser = securityUtil.getCurrentUser();
        return enrollmentRepository.findByStudentAndCourse(currentUser, course).isPresent();
    }

    private CourseResponse mapToCourseResponse(Course course) {
        return mapToCourseResponse(course, true);
    }

    private CourseResponse mapToCourseResponse(Course course, boolean canAccessLessons) {
        return CourseResponse.builder()
                .id(course.getId())
                .title(course.getTitle())
                .description(course.getDescription())
                .thumbnail(course.getThumbnail())
                .price(course.getPrice())
                .category(course.getCategory() != null ? course.getCategory().name() : null)
                .level(course.getLevel() != null ? course.getLevel().name() : null)
                .status(course.getStatus() != null ? course.getStatus().name() : null)
                .rating(course.getRating())
                .totalStudents(course.getTotalStudents())
                .instructorId(course.getInstructor().getId())
                .instructorName(course.getInstructor().getFullName())
                .createdAt(course.getCreatedAt())
                .modules(course.getModules() != null
                        ? course.getModules().stream()
                        .map(module -> mapToModuleResponse(module, canAccessLessons))
                        .collect(Collectors.toList())
                        : List.of())
                .build();
    }

    private CourseSummaryResponse mapToSummaryResponse(Course course) {
        return CourseSummaryResponse.builder()
                .id(course.getId())
                .title(course.getTitle())
                .thumbnail(course.getThumbnail())
                .price(course.getPrice())
                .category(course.getCategory() != null ? course.getCategory().name() : null)
                .level(course.getLevel() != null ? course.getLevel().name() : null)
                .rating(course.getRating())
                .totalStudents(course.getTotalStudents())
                .instructorName(course.getInstructor().getFullName())
                .build();
    }

    private ModuleResponse mapToModuleResponse(Module module) {
        return mapToModuleResponse(module, true);
    }

    private ModuleResponse mapToModuleResponse(Module module, boolean canAccessLessons) {
        return ModuleResponse.builder()
                .id(module.getId())
                .title(module.getTitle())
                .description(module.getDescription())
                .orderIndex(module.getOrderIndex())
                .lessons(module.getLessons() != null
                        ? module.getLessons().stream()
                        .sorted(Comparator.comparing(Lesson::getOrderIndex,
                                        Comparator.nullsLast(Integer::compareTo))
                                .thenComparing(Lesson::getId, Comparator.nullsLast(Long::compareTo)))
                        .map(l -> LessonResponse.builder()
                        .id(l.getId())
                        .title(l.getTitle())
                        .content(canAccessLessons ? l.getContent() : null)
                        .videoUrl(canAccessLessons ? l.getVideoUrl() : null)
                        .fileUrl(canAccessLessons ? l.getFileUrl() : null)
                        .durationMinutes(l.getDurationMinutes())
                        .orderIndex(l.getOrderIndex())
                        .type(l.getType() != null ? l.getType().name() : null)
                        .build()).collect(Collectors.toList())
                        : List.of())
                .build();
    }
}