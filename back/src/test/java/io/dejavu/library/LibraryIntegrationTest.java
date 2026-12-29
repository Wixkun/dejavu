package io.dejavu.library;

import com.jayway.jsonpath.JsonPath;
import io.dejavu.catalog.CatalogService;
import io.dejavu.common.ApiErrors;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.condition.EnabledIf;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.DockerClientFactory;
import static io.dejavu.catalog.CatalogModels.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@EnabledIf("databaseAvailable")
@SpringBootTest(properties = {
        "dejavu.admin.username=testadmin", "dejavu.admin.password=disposable-integration-pass",
        "dejavu.admin.display-name=Test admin", "dejavu.tmdb-token=",
        "dejavu.library-translations.initial-delay=PT1H"
})
@AutoConfigureMockMvc
class LibraryIntegrationTest {
    private static final String EXTERNAL = System.getenv("DEJAVU_TEST_DB_URL");
    private static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:17-alpine");

    static boolean databaseAvailable() { return EXTERNAL != null || DockerClientFactory.instance().isDockerAvailable(); }

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry properties) {
        if (EXTERNAL != null) {
            if (!EXTERNAL.endsWith("/dejavu_test")) throw new IllegalArgumentException("Use an isolated database named dejavu_test");
            properties.add("spring.datasource.url", () -> EXTERNAL);
            properties.add("spring.datasource.username", () -> System.getenv("DEJAVU_TEST_DB_USER"));
            properties.add("spring.datasource.password", () -> System.getenv("DEJAVU_TEST_DB_PASSWORD"));
            return;
        }
        POSTGRES.start();
        properties.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        properties.add("spring.datasource.username", POSTGRES::getUsername);
        properties.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @AfterAll static void stopDatabase() { if (POSTGRES.isRunning()) POSTGRES.stop(); }

    @Autowired MockMvc api;
    @Autowired LibraryTranslations translations;
    @MockitoBean CatalogService catalog;

    @BeforeEach void catalogFixtures() {
        var date = LocalDate.of(2020, 1, 1);
        var movie = new Media(42, "movie", "Film fixture", "Film fixture", null, null,
                date, BigDecimal.TEN, 500, "", List.of(18));
        var tv = new Media(42, "anime", "Anime fixture", "Anime fixture", null, null,
                date, BigDecimal.TEN, 300, "", List.of(16));
        var seasons = List.of(summary(0, date), summary(1, null), summary(2, date), summary(3, LocalDate.now().plusDays(30)));
        when(catalog.details(Kind.MOVIE, 42, "en")).thenReturn(details(movie, List.of(), "Released"));
        when(catalog.details(Kind.TV, 42, "en")).thenReturn(details(tv, seasons, "Ended", new Broadcast(1, 220, "finale", date)));
        when(catalog.titles(Kind.MOVIE, 42, "fr")).thenReturn(new Titles("Film en français", Map.of()));
        when(catalog.titles(Kind.TV, 42, "fr")).thenReturn(new Titles("Anime en français", Map.of(1, "Premier arc")));
        for (int number : List.of(0, 1, 2, 3)) {
            var day = number == 3 ? LocalDate.now().plusDays(30) : date;
            when(catalog.season(42, number, "en")).thenReturn(new Season(100 + number, number, "Season " + number, null,
                    day, "", BigDecimal.TEN,
                    List.of(new Episode(200 + number, 1, "Episode 1", null, day, 23, "", null))));
        }
    }

    @Test void libraryRatingsProgressIsolationAndStatistics() throws Exception {
        api.perform(get("/api/v1/library")).andExpect(status().isUnauthorized());
        api.perform(post("/api/v1/auth/login").param("username", "testadmin")
                .param("password", "disposable-integration-pass")).andExpect(status().isForbidden());

        var admin = login("testadmin");
        api.perform(post("/api/v1/admin/users").session(admin).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("""
                  {"username":"second","displayName":"Second","password":"disposable-integration-pass"}
                """)).andExpect(status().isOk()).andExpect(jsonPath("$.passwordHash").doesNotExist());
        var other = login("second");
        api.perform(get("/api/v1/admin/users").session(other)).andExpect(status().isForbidden());

        var film = """
                  {"reference":{"tmdbType":"MOVIE","tmdbId":42},"status":"COMPLETED","rating":9.5,
                   "review":"Only I can read this"}
                """;
        var movieResponse = api.perform(post("/api/v1/library/media").session(admin).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(film))
                .andExpect(status().isOk()).andExpect(jsonPath("$.media.mediaType").value("movie")).andReturn();
        int movieId = JsonPath.read(movieResponse.getResponse().getContentAsString(), "$.id");
        api.perform(post("/api/v1/library/media").session(admin).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(film))
                .andExpect(status().isOk());
        api.perform(get("/api/v1/library").session(admin)).andExpect(jsonPath("$.length()").value(1));
        api.perform(get("/api/v1/library/media/" + movieId).session(other)).andExpect(status().isNotFound());
        api.perform(patch("/api/v1/library/media/" + movieId).session(other).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"DROPPED\",\"version\":0}")).andExpect(status().isNotFound());
        api.perform(post("/api/v1/library/media").session(other).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(film.replace("9.5", "5.5").replace("Only I can read this", "Second private note"))).andExpect(status().isOk());
        api.perform(get("/api/v1/community/top-rated")).andExpect(jsonPath("$.results[0].community.average").value(7.5))
                .andExpect(jsonPath("$.results[0].community.count").value(2)).andExpect(jsonPath("$.results[0].review").doesNotExist());

        var tvResponse = api.perform(post("/api/v1/library/seasons").session(admin).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("""
                  {"reference":{"tmdbType":"TV","tmdbId":42,"seasonNumber":1},"status":"PLAN_TO_WATCH","episodesWatched":0,"rating":8.5}
                """)).andExpect(status().isOk()).andExpect(jsonPath("$.trackedSeasons").value(1))
                .andExpect(jsonPath("$.seasons[1].episodeCount").value(1))
                .andExpect(jsonPath("$.seasons[1].airedCount").value(1))
                .andExpect(jsonPath("$.seasons[1].airingComplete").value(true)).andReturn();
        int tvId = JsonPath.read(tvResponse.getResponse().getContentAsString(), "$.id");
        int seasonId = JsonPath.read(tvResponse.getResponse().getContentAsString(), "$.seasons[1].id");
        api.perform(get("/api/v1/library?language=fr").session(admin)).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].media.title").value("Anime fixture"))
                .andExpect(jsonPath("$[0].translationPending").value(true));
        translations.refresh();
        api.perform(get("/api/v1/library?language=fr").session(admin)).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].media.title").value("Anime en français"))
                .andExpect(jsonPath("$[0].translationPending").value(false))
                .andExpect(jsonPath("$[0].seasons[1].title").value("Premier arc"))
                .andExpect(jsonPath("$[0].seasons[1].rating").value(8.5))
                .andExpect(jsonPath("$[0].seasons[2].title").value("Season 2"))
                .andExpect(jsonPath("$[1].media.title").value("Film en français"))
                .andExpect(jsonPath("$[1].review").value("Only I can read this"));
        api.perform(get("/api/v1/library?language=en").session(admin)).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].media.title").value("Anime fixture"))
                .andExpect(jsonPath("$[0].seasons[1].title").value("Season 1"))
                .andExpect(jsonPath("$[0].translationPending").value(false));
        api.perform(post("/api/v1/library/seasons/" + seasonId + "/progress").session(admin).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"delta\":1,\"version\":0}")).andExpect(status().isOk())
                .andExpect(jsonPath("$.seasons[1].status").value("COMPLETED"))
                .andExpect(jsonPath("$.seasons[1].episodesWatched").value(1));
        api.perform(post("/api/v1/library/seasons/" + seasonId + "/progress").session(admin).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"delta\":1,\"version\":0}")).andExpect(status().isConflict());

        api.perform(post("/api/v1/library/media/" + tvId + "/seasons").session(admin).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"all\":true,\"status\":\"PLAN_TO_WATCH\"}")).andExpect(status().isOk())
                .andExpect(jsonPath("$.seasons[0].status").isEmpty())
                .andExpect(jsonPath("$.seasons[1].status").value("COMPLETED"))
                .andExpect(jsonPath("$.seasons[1].rating").value(8.5))
                .andExpect(jsonPath("$.seasons[2].status").value("PLAN_TO_WATCH"))
                .andExpect(jsonPath("$.seasons[3].status").isEmpty());
        var combined = """
                {"rating":7.5,"review":"Saved with seasons","version":0,
                 "selection":{"numbers":[0,3],"status":"DROPPED"}}
                """;
        api.perform(patch("/api/v1/library/media/" + tvId).session(admin).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(combined.replace("\"version\":0", "\"version\":1"))).andExpect(status().isConflict());
        api.perform(get("/api/v1/library/media/" + tvId).session(admin))
                .andExpect(jsonPath("$.seasons[0].status").isEmpty()).andExpect(jsonPath("$.review").isEmpty());
        api.perform(patch("/api/v1/library/media/" + tvId).session(admin).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(combined)).andExpect(status().isOk())
                .andExpect(jsonPath("$.seasons[0].status").value("DROPPED"))
                .andExpect(jsonPath("$.seasons[3].status").value("DROPPED"))
                .andExpect(jsonPath("$.seasons[1].status").value("COMPLETED"))
                .andExpect(jsonPath("$.review").value("Saved with seasons"));
        int futureSeason = JsonPath.read(tvResponse.getResponse().getContentAsString(), "$.seasons[3].id");
        api.perform(patch("/api/v1/library/seasons/" + futureSeason).session(admin).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"COMPLETED\",\"version\":0}")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("season_not_finished"));
        api.perform(post("/api/v1/community/ratings/batch").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"references\":[{\"tmdbType\":\"TV\",\"tmdbId\":42},{\"tmdbType\":\"TV\",\"tmdbId\":42,\"seasonNumber\":1}]}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].community.average").value(7.5))
                .andExpect(jsonPath("$[0].personalRating").isEmpty()).andExpect(jsonPath("$[1].community.average").value(8.5));
        api.perform(patch("/api/v1/library/media/" + tvId).session(admin).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"rating\":7.3,\"version\":1}")).andExpect(status().isBadRequest());
        api.perform(patch("/api/v1/library/media/" + tvId).session(admin).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"rating\":null,\"version\":1}")).andExpect(status().isOk());
        api.perform(get("/api/v1/statistics/me").session(admin)).andExpect(jsonPath("$.completed.MOVIE").value(1))
                .andExpect(jsonPath("$.episodesWatched").value(1)).andExpect(jsonPath("$.time.minutes").value(143))
                .andExpect(jsonPath("$.completedWithoutDate").value(1));
        api.perform(delete("/api/v1/library/seasons/" + seasonId + "?version=1").session(admin).with(csrf())).andExpect(status().isOk());
        api.perform(delete("/api/v1/library/media/" + movieId + "?version=0").session(admin).with(csrf())).andExpect(status().isNoContent());
        api.perform(get("/api/v1/community/top-rated")).andExpect(jsonPath("$.results[0].community.average").value(5.5));
        api.perform(get("/api/v1/statistics/me").session(admin)).andExpect(jsonPath("$.episodesWatched").value(0));
        api.perform(post("/api/v1/auth/logout").session(admin).with(csrf())).andExpect(status().isNoContent());
        api.perform(get("/api/v1/library")).andExpect(status().isUnauthorized());
    }

    @Test @Transactional void collectionAddKeepsExistingFilmsAndUsesIndividualRatings() throws Exception {
        var movies = List.of(movie(61), movie(62), movie(63), movie(64));
        when(catalog.collection(123, "en")).thenReturn(new CollectionResult("Collection fixture", movies));
        for (var movie : movies) when(catalog.details(Kind.MOVIE, movie.id(), "en")).thenReturn(details(movie, List.of(), "Released"));
        var admin = login("testadmin");
        api.perform(post("/api/v1/library/media").session(admin).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"reference":{"tmdbType":"MOVIE","tmdbId":61},"status":"COMPLETED","rating":9.5,"review":"Existing review"}
                        """)).andExpect(status().isOk());

        var endpoint = "/api/v1/library/collections/123/films";
        var batch = """
                {"status":"WATCHING","films":[{"tmdbId":61,"rating":1},{"tmdbId":62,"rating":7.5},
                  {"tmdbId":63,"rating":8},{"tmdbId":64,"rating":null}]}
                """;
        api.perform(post(endpoint).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(batch))
                .andExpect(status().isUnauthorized());
        for (var invalid : List.of(batch.replace("64", "99"), batch.replace("64", "63"), batch.replace("7.5", "7.3"))) {
            api.perform(post(endpoint).session(admin).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(invalid))
                    .andExpect(status().isBadRequest());
        }
        when(catalog.details(Kind.MOVIE, 64, "en")).thenThrow(ApiErrors.missing());
        api.perform(post(endpoint).session(admin).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(batch))
                .andExpect(status().isNotFound());
        api.perform(get("/api/v1/library/tracking/movie/62").session(admin)).andExpect(jsonPath("$.entry").isEmpty());
        doReturn(details(movies.getLast(), List.of(), "Released")).when(catalog).details(Kind.MOVIE, 64, "en");
        api.perform(post(endpoint).session(admin).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(batch))
                .andExpect(status().isOk()).andExpect(jsonPath("$.added").value(3));
        api.perform(post(endpoint).session(admin).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(batch))
                .andExpect(status().isOk()).andExpect(jsonPath("$.added").value(0));
        api.perform(get("/api/v1/library/tracking/movie/61").session(admin))
                .andExpect(jsonPath("$.entry.status").value("COMPLETED"))
                .andExpect(jsonPath("$.entry.rating").value(9.5)).andExpect(jsonPath("$.entry.review").value("Existing review"));
        api.perform(get("/api/v1/library/tracking/movie/62").session(admin))
                .andExpect(jsonPath("$.entry.status").value("WATCHING")).andExpect(jsonPath("$.entry.rating").value(7.5));
        api.perform(get("/api/v1/library/tracking/movie/63").session(admin))
                .andExpect(jsonPath("$.entry.status").value("WATCHING")).andExpect(jsonPath("$.entry.rating").value(8));
        api.perform(get("/api/v1/library/tracking/movie/64").session(admin))
                .andExpect(jsonPath("$.entry.status").value("WATCHING")).andExpect(jsonPath("$.entry.rating").isEmpty());
    }

    private Media movie(int id) {
        var title = "Film " + id;
        return new Media(id, "movie", title, title, null, null, LocalDate.of(2020, 1, 1), BigDecimal.TEN, 500, "", List.of(18));
    }

    private MockHttpSession login(String username) throws Exception {
        return (MockHttpSession) api.perform(post("/api/v1/auth/login").with(csrf()).param("username", username)
                .param("password", "disposable-integration-pass"))
                .andExpect(status().isNoContent()).andReturn().getRequest().getSession(false);
    }

    private SeasonSummary summary(int number, LocalDate date) {
        return new SeasonSummary(100 + number, number, "Season " + number, null, date, "", 1, BigDecimal.TEN);
    }

    private Details details(Media media, List<SeasonSummary> seasons, String status) {
        return details(media, seasons, status, null);
    }

    private Details details(Media media, List<SeasonSummary> seasons, String status, Broadcast last) {
        return new Details(media, List.of(), status, "en", media.kind() == Kind.MOVIE ? 120 : null,
                seasons.size(), seasons.size(), seasons, List.of(), List.of(), List.of(), List.of(),
                null, null, List.of(), List.of(), null, last, null);
    }
}
