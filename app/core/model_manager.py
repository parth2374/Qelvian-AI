import time
from typing import List


class ModelManager:

    def __init__(self, models: List[str]):
        self.models = models
        self.current_index = 0
        self.exhausted_models = set()

    def current_model(self):

        while (
            self.current_index < len(self.models)
            and self.models[self.current_index] in self.exhausted_models
        ):
            self.current_index += 1

        if self.current_index >= len(self.models):
            return None

        return self.models[self.current_index]

    def mark_exhausted(self, model: str):

        self.exhausted_models.add(model)

        if (
            self.current_index < len(self.models)
            and self.models[self.current_index] == model
        ):
            self.current_index += 1

    def has_next_model(self):

        return self.current_model() is not None

    def next_model(self):

        self.current_index += 1

        return self.current_model()