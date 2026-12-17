
jest.mock("../../src/config/database", () => ({
    connect: jest.fn(),
    query: jest.fn(),
}));

const pool = require("../../src/config/database");

const {
    runBillingPeriodMaintenance,
} = require("../../src/jobs/billing-period.job");

describe("Billing period maintenance job", () => {
    let client;

    beforeEach(() => {
        jest.clearAllMocks();

        client = {
            query: jest.fn(),
            release: jest.fn(),
        };

        pool.connect.mockResolvedValue(client);

        pool.query
            .mockResolvedValueOnce({
                rows: [{ id: "job-001" }],
            })
            .mockResolvedValue({
                rows: [],
                rowCount: 0,
            });
    });

    test("should renew expired Free subscriptions and expire paid subscriptions", async () => {
        client.query
            .mockResolvedValueOnce({ rows: [] }) 
            .mockResolvedValueOnce({ rows: [{ locked: true }] })
            .mockResolvedValueOnce({ rowCount: 2, rows: [] })
            .mockResolvedValueOnce({ rowCount: 1, rows: [] })
            .mockResolvedValueOnce({ rows: [] });

        const result = await runBillingPeriodMaintenance();

        expect(result.skipped).toBe(false);
        expect(result.freeSubscriptionsRenewed).toBe(2);
        expect(result.paidSubscriptionsExpired).toBe(1);

        expect(client.query).toHaveBeenCalledWith("COMMIT");
        expect(client.release).toHaveBeenCalledTimes(1);

        expect(pool.query).toHaveBeenCalledWith(
            expect.stringContaining("UPDATE job_executions"),
            expect.arrayContaining([
                "job-001",
                expect.any(Number),
                expect.any(String),
            ])
        );
    });

    test("should skip execution when another job holds the advisory lock", async () => {
        client.query
            .mockResolvedValueOnce({ rows: [] })
            .mockResolvedValueOnce({ rows: [{ locked: false }] })
            .mockResolvedValueOnce({ rows: [] });

        const result = await runBillingPeriodMaintenance();

        expect(result.skipped).toBe(true);

        expect(client.query).toHaveBeenCalledWith("ROLLBACK");
        expect(client.release).toHaveBeenCalledTimes(1);

        expect(pool.query).toHaveBeenCalledWith(
            expect.stringContaining("UPDATE job_executions"),
            expect.any(Array)
        );
    });

    test("should record failure when database processing fails", async () => {
        client.query
            .mockRejectedValueOnce(
                new Error("Database unavailable")
            )
            .mockResolvedValueOnce({ rows: [] });

        await expect(
            runBillingPeriodMaintenance()
        ).rejects.toThrow("Database unavailable");

        expect(client.query).toHaveBeenCalledWith("ROLLBACK");
        expect(client.release).toHaveBeenCalledTimes(1);

        expect(pool.query).toHaveBeenCalledWith(
            expect.stringContaining("status = 'FAILED'"),
            [
                "job-001",
                expect.any(Number),
                "Database unavailable",
            ]
        );
    });

    test("should release database client after successful execution", async () => {
        client.query
            .mockResolvedValueOnce({ rows: [] })
            .mockResolvedValueOnce({ rows: [{ locked: true }] })
            .mockResolvedValueOnce({ rowCount: 0, rows: [] })
            .mockResolvedValueOnce({ rowCount: 0, rows: [] })
            .mockResolvedValueOnce({ rows: [] });

        await runBillingPeriodMaintenance();

        expect(client.release).toHaveBeenCalledTimes(1);
    });
});
