package io.dejavu.library;

import io.dejavu.catalog.CatalogModels.Category;
import io.dejavu.catalog.CatalogModels.Kind;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import static io.dejavu.library.LibraryModels.Status;

// Aggregate projections and compare-and-set writes use JDBC. These mappings validate the domain tables with Hibernate.
@Entity @Table(name = "media")
class StoredMedia {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    @Enumerated(EnumType.STRING) Kind tmdbType;
    Integer tmdbId;
    @Enumerated(EnumType.STRING) Category mediaType;
    String title;
    String originalTitle;
    String posterPath;
    String backdropPath;
    LocalDate releaseDate;
    Integer runtime;
    String airingStatus;
    Integer seasonCount;
    Integer episodeCount;
    BigDecimal ratingAverage;
    Integer ratingCount;
    String overview;
    Integer[] genreIds;
    String referenceLocale;
    Instant syncedAt;
    Instant createdAt;
    Instant updatedAt;
    protected StoredMedia() {}
}

@Entity @Table(name = "season")
class StoredSeason {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "media_id") StoredMedia media;
    Integer tmdbSeasonId;
    Integer seasonNumber;
    String title;
    String posterPath;
    LocalDate airDate;
    Integer episodeCount;
    Integer airedCount;
    boolean airingComplete;
    BigDecimal ratingAverage;
    String overview;
    Integer[] episodeRuntimes;
    Instant syncedAt;
    Instant createdAt;
    Instant updatedAt;
    protected StoredSeason() {}
}

@MappedSuperclass
abstract class PersonalFields {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    Long userId;
    @Enumerated(EnumType.STRING) Status status;
    @Column(precision = 3, scale = 1) BigDecimal rating;
    String review;
    LocalDate startDate;
    LocalDate endDate;
    @Version Long version;
    Instant createdAt;
    Instant updatedAt;
}

@Entity @Table(name = "user_media")
class StoredUserMedia extends PersonalFields {
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "media_id") StoredMedia media;
    @Enumerated(EnumType.STRING) Kind tmdbType;
    protected StoredUserMedia() {}
}

@Entity @Table(name = "user_season")
class StoredUserSeason extends PersonalFields {
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "season_id") StoredSeason season;
    Long mediaId;
    Integer episodesWatched;
    Integer reopenedForEpisodeCount;
    protected StoredUserSeason() {}
}
