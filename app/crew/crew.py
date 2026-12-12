# from crewai import Crew, Process

# from app.crew.agents import (
#     create_researcher,
#     create_developer,
#     create_tester,
#     create_reviewer,
# )

# from app.crew.tasks import (
#     create_research_task,
#     create_development_task,
#     create_test_task,
#     create_review_task,
# )


# def build_research_stage(
#     workspace: str,
#     workspace_id: str,
#     user_request: str,
#     model: str,
#     event_emitter=None,
# ):
#     researcher = create_researcher(
#         workspace=workspace,
#         workspace_id=workspace_id,
#         model=model,
#         event_emitter=event_emitter,
#     )

#     task = create_research_task(
#         researcher=researcher,
#         user_request=user_request,
#     )

#     return Crew(
#         agents=[researcher],
#         tasks=[task],
#         process=Process.sequential,
#         verbose=True,
#     )


# def build_development_stage(
#     workspace: str,
#     workspace_id: str,
#     user_request: str,
#     research_report: str,
#     approved_plan: str,
#     model: str,
#     event_emitter=None,
# ):
#     developer = create_developer(
#         workspace=workspace,
#         workspace_id=workspace_id,
#         model=model,
#         event_emitter=event_emitter,
#     )

#     task = create_development_task(
#         developer=developer,
#         user_request=user_request,
#         research_report=research_report,
#         approved_plan=approved_plan,
#     )

#     return Crew(
#         agents=[developer],
#         tasks=[task],
#         process=Process.sequential,
#         verbose=True,
#     )


# def build_test_stage(
#     workspace: str,
#     workspace_id: str,
#     user_request: str,
#     research_report: str,
#     developer_report: str,
#     model: str,
#     event_emitter=None,
# ):
#     tester = create_tester(
#         workspace=workspace,
#         workspace_id=workspace_id,
#         model=model,
#         event_emitter=event_emitter,
#     )

#     task = create_test_task(
#         tester=tester,
#         user_request=user_request,
#         research_report=research_report,
#         developer_report=developer_report,
#     )

#     return Crew(
#         agents=[tester],
#         tasks=[task],
#         process=Process.sequential,
#         verbose=True,
#     )


# def build_review_stage(
#     workspace: str,
#     workspace_id: str,
#     user_request: str,
#     research_report: str,
#     developer_report: str,
#     test_report: str,
#     model: str,
#     event_emitter=None,
# ):
#     reviewer = create_reviewer(
#         workspace=workspace,
#         workspace_id=workspace_id,
#         model=model,
#         event_emitter=event_emitter,
#     )

#     task = create_review_task(
#         reviewer=reviewer,
#         user_request=user_request,
#         research_report=research_report,
#         developer_report=developer_report,
#         test_report=test_report,
#     )

#     return Crew(
#         agents=[reviewer],
#         tasks=[task],
#         process=Process.sequential,
#         verbose=True,
#     )

from crewai import Crew, Process

from app.crew.agents import (
    create_researcher,
    create_developer,
    create_tester,
    create_reviewer,
)

from app.crew.tasks import (
    create_research_task,
    create_development_task,
    create_test_task,
    create_review_task,
)


def build_research_stage(
    workspace: str,
    workspace_id: str,
    user_request: str,
    model: str,
    event_emitter=None,
):
    researcher = create_researcher(
        workspace=workspace,
        workspace_id=workspace_id,
        model=model,
        event_emitter=event_emitter,
    )

    task = create_research_task(
        researcher=researcher,
        user_request=user_request,
    )

    return Crew(
        agents=[researcher],
        tasks=[task],
        process=Process.sequential,
        verbose=True,
    )


def build_development_stage(
    workspace: str,
    workspace_id: str,
    user_request: str,
    research_report: str,
    approved_plan: str,
    model: str,
    event_emitter=None,
):
    developer = create_developer(
        workspace=workspace,
        workspace_id=workspace_id,
        model=model,
        event_emitter=event_emitter,
    )

    task = create_development_task(
        developer=developer,
        user_request=user_request,
        research_report=research_report,
        approved_plan=approved_plan,
    )

    return Crew(
        agents=[developer],
        tasks=[task],
        process=Process.sequential,
        verbose=True,
    )


def build_test_stage(
    workspace: str,
    workspace_id: str,
    user_request: str,
    research_report: str,
    developer_report: str,
    model: str,
    event_emitter=None,
    verification_phase="after_change"
):
    tester = create_tester(
        workspace=workspace,
        workspace_id=workspace_id,
        model=model,
        event_emitter=event_emitter,
        verification_phase=verification_phase
    )

    task = create_test_task(
        tester=tester,
        user_request=user_request,
        research_report=research_report,
        developer_report=developer_report,
        verification_phase=verification_phase
    )

    return Crew(
        agents=[tester],
        tasks=[task],
        process=Process.sequential,
        verbose=True,
    )


def build_review_stage(
    workspace: str,
    workspace_id: str,
    user_request: str,
    research_report: str,
    developer_report: str,
    test_report: str,
    model: str,
    event_emitter=None,
):
    reviewer = create_reviewer(
        workspace=workspace,
        workspace_id=workspace_id,
        model=model,
        event_emitter=event_emitter,
    )

    task = create_review_task(
        reviewer=reviewer,
        user_request=user_request,
        research_report=research_report,
        developer_report=developer_report,
        test_report=test_report,
    )

    return Crew(
        agents=[reviewer],
        tasks=[task],
        process=Process.sequential,
        verbose=True,
    )