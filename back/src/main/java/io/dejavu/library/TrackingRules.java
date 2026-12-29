package io.dejavu.library;

import io.dejavu.common.ApiErrors;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import static io.dejavu.library.LibraryModels.*;

final class TrackingRules {
    private TrackingRules() {}

    static void validate(BigDecimal rating, LocalDate start, LocalDate end, LocalDate today) {
        if (rating != null && (rating.compareTo(BigDecimal.ONE) < 0 || rating.compareTo(BigDecimal.TEN) > 0
                || rating.multiply(BigDecimal.valueOf(2)).stripTrailingZeros().scale() > 0)) {
            throw ApiErrors.bad("invalid_rating");
        }
        if ((start != null && start.isAfter(today)) || (end != null && end.isAfter(today))
                || (start != null && end != null && start.isAfter(end))) {
            throw ApiErrors.bad("invalid_dates");
        }
    }

    static String review(String value) { return value == null || value.isBlank() ? null : value; }

    static Progress progress(SeasonState season, Status selected, int watched, boolean manualCompletion, LocalDate today) {
        if (selected == null) throw ApiErrors.bad("status_required");
        if (manualCompletion && selected == Status.COMPLETED) {
            if ((season.airDate() != null && season.airDate().isAfter(today))
                    || (season.aired() != null && !season.complete())) throw ApiErrors.bad("season_not_finished");
            if (season.total() != null) watched = season.total();
        }
        if (watched < 0 || watched > 100_000 || (season.total() != null && watched > season.total()
                && watched > season.watched())) throw ApiErrors.bad("invalid_progress");
        if (selected == Status.DROPPED) return new Progress(selected, watched);
        if (!manualCompletion && selected == Status.COMPLETED && watched < season.watched()) {
            selected = watched > 0 ? Status.WATCHING : Status.PLAN_TO_WATCH;
        }
        if (season.complete() && season.total() != null && season.total() > 0 && watched == season.total()) {
            return new Progress(Status.COMPLETED, watched);
        }
        if (watched > 0 && selected == Status.PLAN_TO_WATCH) selected = Status.WATCHING;
        return new Progress(selected, watched);
    }

    static boolean available(LocalDate airDate, Integer aired, LocalDate today) {
        return aired != null && aired > 0 || airDate != null && !airDate.isAfter(today);
    }

    static ProgressSummary summarize(List<SeasonItem> seasons, LocalDate today) {
        var main = seasons.stream().filter(season -> season.number() > 0).toList();
        var tracked = main.stream().filter(season -> season.status() != null).toList();
        var available = main.stream().filter(season -> available(season.airDate(), season.airedCount(), today)).toList();
        var active = tracked.stream().filter(season -> season.airDate() == null || !season.airDate().isAfter(today)).toList();
        var completed = (int) tracked.stream().filter(season -> season.status() == Status.COMPLETED).count();
        var watched = tracked.stream().mapToInt(SeasonItem::episodesWatched).sum();
        var aired = available.stream().mapToInt(season -> season.airedCount() == null ? 0 : season.airedCount()).sum();
        var newSeasons = (int) available.stream().filter(season -> season.status() == null).count();
        var upToDate = aired > 0 && available.stream().allMatch(season -> season.airedCount() != null
                && season.status() != null && season.episodesWatched() >= season.airedCount());
        Status status = null;
        if (!tracked.isEmpty()) {
            if (active.stream().anyMatch(season -> season.status() == Status.WATCHING)) status = Status.WATCHING;
            else if (!available.isEmpty() && available.stream().allMatch(season -> season.status() == Status.COMPLETED)) status = Status.COMPLETED;
            else if (tracked.stream().allMatch(season -> season.status() == Status.DROPPED)) status = Status.DROPPED;
            else if (!available.isEmpty() && available.stream().allMatch(season -> season.status() == Status.COMPLETED || season.status() == Status.DROPPED)
                    && available.stream().anyMatch(season -> season.status() == Status.DROPPED)) status = Status.DROPPED;
            else if (completed > 0) status = Status.WATCHING;
            else if (tracked.stream().anyMatch(season -> season.status() == Status.PLAN_TO_WATCH)) status = Status.PLAN_TO_WATCH;
        }
        return new ProgressSummary(status, tracked.size(), completed, watched, aired, upToDate, newSeasons);
    }
}
