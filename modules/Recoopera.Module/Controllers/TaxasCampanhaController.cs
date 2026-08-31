using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;
using System.Text.Json;

namespace Recoopera.Module.Controllers;

[ApiController]
public class TaxasCampanhaController : ControllerBase
{
    private readonly TaxasCampanhaStore _store;

    public TaxasCampanhaController(TaxasCampanhaStore store)
    {
        _store = store;
    }

    // Público: front usa para carregar taxas ao iniciar.
    [HttpGet("api/config/taxas-campanha")]
    public IActionResult Get() => Ok(_store.Get());

    // Metadado usado pela home para compor o feed operacional.
    [HttpGet("api/config/taxas-campanha/status")]
    public IActionResult GetStatus()
        => Ok(new { updatedAtUtc = _store.GetLastUpdatedUtc() });

    // Admin (mantém a regra atual do endpoint para não alterar o fluxo existente).
    [HttpPut("api/admin/taxas-campanha")]
    public IActionResult Save([FromBody] Dictionary<string, decimal> matrix)
    {
        if (matrix is null || matrix.Count == 0)
            return BadRequest(new { message = "Matriz vazia" });

        _store.Save(matrix);
        return Ok(new
        {
            message = "Taxas atualizadas",
            count = matrix.Count,
            updatedAtUtc = _store.GetLastUpdatedUtc()
        });
    }
}

public sealed record HomeNotice(
    Guid Id,
    string Titulo,
    string Mensagem,
    string Tipo,
    bool Fixado,
    DateTime CriadoEmUtc,
    string CriadoPor);

public sealed record CreateHomeNoticeRequest(
    string? Titulo,
    string? Mensagem,
    string? Tipo,
    bool Fixado = false);

internal static class HomeNoticeStore
{
    private static readonly object Sync = new();
    private static readonly JsonSerializerOptions JsonOptions = new() { WriteIndented = true };
    private static readonly string FilePath = Path.Combine(AppContext.BaseDirectory, "home-avisos.json");

    public static IReadOnlyList<HomeNotice> GetAll()
    {
        lock (Sync)
        {
            return ReadUnsafe()
                .OrderByDescending(item => item.Fixado)
                .ThenByDescending(item => item.CriadoEmUtc)
                .ToArray();
        }
    }

    public static HomeNotice Create(CreateHomeNoticeRequest request, string author)
    {
        var title = (request.Titulo ?? string.Empty).Trim();
        var message = (request.Mensagem ?? string.Empty).Trim();
        var type = NormalizeType(request.Tipo);

        if (title.Length is < 3 or > 120)
            throw new ArgumentException("O título deve ter entre 3 e 120 caracteres.");

        if (message.Length is < 3 or > 1200)
            throw new ArgumentException("A mensagem deve ter entre 3 e 1200 caracteres.");

        lock (Sync)
        {
            var items = ReadUnsafe();
            var notice = new HomeNotice(
                Guid.NewGuid(),
                title,
                message,
                type,
                request.Fixado,
                DateTime.UtcNow,
                string.IsNullOrWhiteSpace(author) ? "Administrador" : author.Trim());

            items.Add(notice);
            WriteUnsafe(items);
            return notice;
        }
    }

    public static bool Delete(Guid id)
    {
        lock (Sync)
        {
            var items = ReadUnsafe();
            var removed = items.RemoveAll(item => item.Id == id) > 0;
            if (removed)
                WriteUnsafe(items);

            return removed;
        }
    }

    private static List<HomeNotice> ReadUnsafe()
    {
        if (!File.Exists(FilePath))
            return new List<HomeNotice>();

        try
        {
            using var stream = new FileStream(FilePath, FileMode.Open, FileAccess.Read, FileShare.Read);
            return JsonSerializer.Deserialize<List<HomeNotice>>(stream) ?? new List<HomeNotice>();
        }
        catch (JsonException)
        {
            return new List<HomeNotice>();
        }
    }

    private static void WriteUnsafe(List<HomeNotice> items)
    {
        var tempPath = FilePath + ".tmp";
        using (var stream = new FileStream(tempPath, FileMode.Create, FileAccess.Write, FileShare.None))
            JsonSerializer.Serialize(stream, items, JsonOptions);

        File.Move(tempPath, FilePath, true);
    }

    private static string NormalizeType(string? value)
    {
        var normalized = (value ?? "informacao").Trim().ToLowerInvariant();
        return normalized is "informacao" or "atencao" or "importante"
            ? normalized
            : "informacao";
    }
}

[ApiController]
[Authorize]
public class HomeFeedController : ControllerBase
{
    [HttpGet("api/inicio/avisos")]
    public IActionResult GetNotices()
        => Ok(HomeNoticeStore.GetAll());

    [HttpPost("api/inicio/avisos")]
    [Authorize(Roles = "Admin")]
    public IActionResult CreateNotice([FromBody] CreateHomeNoticeRequest request)
    {
        try
        {
            var author = User.FindFirstValue("NomeCompleto")
                ?? User.Identity?.Name
                ?? "Administrador";
            var notice = HomeNoticeStore.Create(request, author);
            return Created($"/api/inicio/avisos/{notice.Id}", notice);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpDelete("api/inicio/avisos/{id:guid}")]
    [Authorize(Roles = "Admin")]
    public IActionResult DeleteNotice(Guid id)
        => HomeNoticeStore.Delete(id) ? NoContent() : NotFound();
}
