package io.dejavu.library;

import io.dejavu.catalog.CatalogModels.Kind;
import io.dejavu.catalog.CatalogModels.Media;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class LibraryModels {
    private LibraryModels() {}

    public enum Status { PLAN_TO_WATCH, WATCHING, COMPLETED, DROPPED }
    public record Ref(@NotNull Kind tmdbType, @Positive int tmdbId, @Min(0) @Max(10000) Integer seasonNumber) {}
    public record Score(BigDecimal average, long count) {
        public static final Score EMPTY = new Score(null, 0);
    }
    public record Edit(Status status, BigDecimal rating, @Size(max = 10000) String review,
                       LocalDate startDate, LocalDate endDate, @Min(0) @Max(100000) Integer episodesWatched,
                       @NotNull @PositiveOrZero Long version, @Valid Selection selection) {}
    public record NewEntry(@NotNull @Valid Ref reference, Status status, BigDecimal rating,
                           @Size(max = 10000) String review, LocalDate startDate, LocalDate endDate,
                           @Valid Selection selection) {}
    public record CollectionFilm(@Positive int tmdbId, BigDecimal rating) {}
    public record NewCollection(@NotNull Status status,
                                @NotEmpty @Size(max = 100) List<@NotNull @Valid CollectionFilm> films) {}
    public record Selection(@Size(max = 100) List<@NotNull @Min(0) @Max(10000) Integer> numbers,
                            boolean all, boolean includeSpecials, @NotNull Status status) {}
    public record Step(@NotNull @Min(-1) @Max(1) Integer delta, @NotNull @PositiveOrZero Long version) {}
    public record NewSeasonEntry(@Valid @NotNull Ref reference, @NotNull Status status, BigDecimal rating,
                                 @Size(max = 10000) String review, LocalDate startDate, LocalDate endDate,
                                 @NotNull @Min(0) @Max(100000) Integer episodesWatched) {}

    public record SeasonItem(long id, int number, String title, String posterPath, LocalDate airDate,
                             Integer episodeCount, Integer airedCount, boolean airingComplete, BigDecimal tmdbRating,
                             Status status, int episodesWatched, BigDecimal rating, String review, LocalDate startDate,
                             LocalDate endDate, Long version, boolean upToDate, boolean progressConflict,
                             boolean newEpisodes, Score community, Instant createdAt, Instant updatedAt) {}

    public record Entry(long id, Media media, String airingStatus, Integer runtime, Status status,
                        BigDecimal rating, String review, LocalDate startDate, LocalDate endDate, long version,
                        Instant createdAt, Instant updatedAt, List<SeasonItem> seasons,
                        int trackedSeasons, int completedSeasons, int episodesWatched, int episodesAired,
                        boolean upToDate, int newSeasons, Score community, boolean translationPending) {}

    record Progress(Status status, int watched) {}
    record SeasonState(int number, LocalDate airDate, Integer total, Integer aired, boolean complete, Status status,
                       int watched, long version) {}
    record ProgressSummary(Status status, int tracked, int completed, int watched, int aired,
                           boolean upToDate, int newSeasons) {}
}
