package com.resumepilot.mocktest;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MockTestQuestionRepository extends JpaRepository<MockTestQuestion, Long> {

    List<MockTestQuestion> findByMockTestIdOrderByQuestionOrderAsc(Long mockTestId);

    Optional<MockTestQuestion> findByIdAndMockTestId(Long id, Long mockTestId);
}
