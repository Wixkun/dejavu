package io.dejavu.catalog;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public final class CatalogModels {
    private CatalogModels() {}
    public enum Kind { MOVIE, TV }
    public enum Category { MOVIE, SERIE, ANIME }
    public record Media(int id, String mediaType, String title, String originalTitle, String posterPath,
                        String backdropPath, LocalDate releaseDate, BigDecimal ratingAverage, int ratingCount,
                        String overview, List<Integer> genreIds) {
        public Kind kind() { return "movie".equals(mediaType) ? Kind.MOVIE : Kind.TV; }
        public Category category() { return Category.valueOf(mediaType.toUpperCase(java.util.Locale.ROOT)); }
    }
    public record Page<T>(List<T> results, int page, int totalPages, Integer totalResults, boolean locallyFiltered) {}
    public record Genre(int id, String name) {}
    public record Person(int id, String name, String character, String profilePath) {}
    public record CollectionRef(int id, String name) {}
    public record CollectionResult(String title, List<Media> results) {}
    public record Option(String code, String name) {}
    public record Options(List<Option> languages, List<Option> countries) {}
    public record Titles(String title, Map<Integer, String> seasons) {}
    public record WatchProvider(int id, String name, String logoPath) {}
    public record FreeWatchOffers(String link, List<WatchProvider> free, List<WatchProvider> ads) {}
    public record WatchOffers(String link, List<WatchProvider> free, List<WatchProvider> ads,
                              List<WatchProvider> subscription, List<WatchProvider> rent, List<WatchProvider> buy) {}
    public record SeasonSummary(Integer tmdbSeasonId, int number, String title, String posterPath, LocalDate airDate,
                                String overview, Integer episodeCount, BigDecimal rating) {}
    public record Episode(int id, int number, String title, String stillPath, LocalDate airDate,
                          Integer runtime, String overview, BigDecimal rating) {}
    public record Season(Integer tmdbSeasonId, int number, String title, String posterPath, LocalDate airDate,
                         String overview, BigDecimal rating, List<Episode> episodes) {}
    public record Broadcast(int season, int episode, String episodeType, LocalDate airDate) {}
    public record Details(@JsonUnwrapped Media media, List<Genre> genres, String status,
                          String originalLanguage, Integer runtime, Integer episodeCount, Integer seasonCount,
                          List<SeasonSummary> seasons, List<String> countries, List<String> studios, List<String> creators,
                          List<Person> cast, String trailerUrl, String homepage, List<Media> similar,
                          List<Media> recommendations, CollectionRef collection, Broadcast lastBroadcast,
                          Broadcast nextBroadcast) {}
}
