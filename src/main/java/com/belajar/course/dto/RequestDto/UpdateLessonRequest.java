package com.belajar.course.dto.RequestDto;

import com.belajar.course.model.enums.LessonType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.Data;

@Data
public class UpdateLessonRequest {

    @NotBlank(message = "Judul lesson wajib diisi")
    private String title;

    private String content;

    private String videoUrl;

    private String fileUrl;

    @PositiveOrZero(message = "Durasi tidak boleh negatif")
    private Integer durationMinutes;

    @NotNull(message = "Urutan lesson wajib diisi")
    @Positive(message = "Urutan lesson harus lebih dari 0")
    private Integer orderIndex;

    @NotNull(message = "Tipe lesson wajib diisi")
    private LessonType type;
}
