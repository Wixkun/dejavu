package io.dejavu.library;

import io.dejavu.catalog.CatalogModels.Category;
import io.dejavu.catalog.CatalogModels.Kind;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.YearMonth;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import static io.dejavu.library.LibraryModels.*;

@Service
class StatisticsService {
    record GenreCount(Kind kind, int genreId, int count) {}
    record Time(long minutes, long estimatedEpisodes, long unmeasuredEpisodes, long unmeasuredFilms) {}
    record Summary(Map<Category, Integer> followed, Map<Category, Integer> completed,
                   Map<Category, Map<Status, Integer>> statuses, int completedSeasons,
                   long episodesWatched, int ratedTitles, BigDecimal averageTitleRating,
                   int completedWithoutDate, Map<String, Map<String, Integer>> ratings,
                   Map<String, Integer> activity, List<GenreCount> genres, Time time) {}
    private record GenreKey(Kind kind, int id) {}

    private final LibraryRead library;
    StatisticsService(LibraryRead library) { this.library = library; }

    @Transactional(readOnly = true)
    public Summary calculate(long user) {
        var data = library.data(user);
        var followed = new EnumMap<Category, Integer>(Category.class);
        var completed = new EnumMap<Category, Integer>(Category.class);
        var statuses = new EnumMap<Category, Map<Status, Integer>>(Category.class);
        var ratings = new TreeMap<String, Map<String, Integer>>();
        var activity = new TreeMap<String, Integer>();
        var genres = new HashMap<GenreKey, Integer>();
        var totalRatings = BigDecimal.ZERO;
        var completedSeasons = 0;
        var missingDate = 0;
        var ratedTitles = 0;
        long watchedEpisodes = 0, missingFilms = 0, estimatedEpisodes = 0, missingEpisodes = 0, minutes = 0;
        for (var entry : data.entries()) {
            var kind = entry.media().category();
            followed.merge(kind, 1, Integer::sum);
            if (entry.status() != null) statuses.computeIfAbsent(kind, key -> new EnumMap<>(Status.class))
                    .merge(entry.status(), 1, Integer::sum);
            if (entry.rating() != null) {
                ratedTitles++;
                totalRatings = totalRatings.add(entry.rating());
                addRating(ratings, kind.name(), entry.rating());
            }
            if (entry.status() == Status.COMPLETED) {
                completed.merge(kind, 1, Integer::sum);
                if (entry.endDate() == null) missingDate++;
                else activity.merge(YearMonth.from(entry.endDate()).toString(), 1, Integer::sum);
                for (var genre : entry.media().genreIds()) genres.merge(new GenreKey(entry.media().kind(), genre), 1, Integer::sum);
                if (kind == Category.MOVIE) {
                    if (entry.runtime() == null) missingFilms++;
                    else minutes += entry.runtime();
                }
            }
            for (var season : entry.seasons()) {
                if (season.status() == null) continue;
                if (season.status() == Status.COMPLETED) completedSeasons++;
                if (season.rating() != null) addRating(ratings, "SEASON", season.rating());
                var seen = season.episodesWatched();
                watchedEpisodes += seen;
                var runtimes = data.runtimes().getOrDefault(season.id(), List.of());
                var mean = runtimes.stream().filter(length -> length > 0).mapToInt(Integer::intValue).average();
                var known = runtimes.stream().limit(seen).filter(length -> length > 0).mapToInt(Integer::intValue).summaryStatistics();
                minutes += known.getSum();
                var unknown = seen - known.getCount();
                if (mean.isPresent()) {
                    estimatedEpisodes += unknown;
                    minutes += Math.round(unknown * mean.getAsDouble());
                } else missingEpisodes += unknown;
            }
        }
        var topGenres = genres.entrySet().stream().map(item -> new GenreCount(item.getKey().kind(), item.getKey().id(), item.getValue()))
                .sorted(Comparator.comparingInt(GenreCount::count).reversed().thenComparing(GenreCount::kind).thenComparingInt(GenreCount::genreId)).limit(12).toList();
        return new Summary(followed, completed, statuses, completedSeasons, watchedEpisodes, ratedTitles,
                ratedTitles == 0 ? null : totalRatings.divide(BigDecimal.valueOf(ratedTitles), 8, RoundingMode.HALF_UP),
                missingDate, ratings, activity, topGenres, new Time(minutes, estimatedEpisodes, missingEpisodes, missingFilms));
    }

    private void addRating(Map<String, Map<String, Integer>> ratings, String category, BigDecimal value) {
        ratings.computeIfAbsent(category, key -> new TreeMap<>()).merge(value.stripTrailingZeros().toPlainString(), 1, Integer::sum);
    }
}
